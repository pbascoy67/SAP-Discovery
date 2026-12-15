import { describe, expect, it } from 'vitest';
import { INITIAL_KNOWLEDGE_CATALOG } from '../../src/server/data/knowledgeCatalog.js';
import {
  analyzeImpact,
  buildAdaptiveQuestions,
  computeMaterialHash,
  detectDomainPattern,
  detectFindingsAndContradictions,
  evaluateReadiness,
  extractExplicitUnknowns,
  generateAlternatives,
  matchKnowledgeCatalog,
  validateAndAnalyzeXy
} from '../../src/server/engine/discoveryEngine.js';
import type { CaseRecord, InterviewAnswer, SapContext } from '../../src/shared/types.js';

function makeBaseCase(overrides?: Partial<CaseRecord>): CaseRecord {
  const context: SapContext = {
    module: 'SAP_HCM_PT',
    product: 'SAP S/4HANA HCM (H4S4)',
    release: 'S/4HANA 2023',
    country: 'Argentina (AR)',
    process: 'Evaluación de tiempos',
    knownConfig: 'TM04',
    scope: 'Planta',
    stakeholders: 'RRHH',
    constraints: 'LCT',
    unknowns: []
  };
  const requirementRaw =
    'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.';
  const xyAnalysis = validateAndAnalyzeXy(requirementRaw, 'Controlar horas extra');
  return {
    id: 'case-1',
    code: 'REQ-001',
    title: 'Redondeo de fichadas',
    status: 'in_discovery',
    isDemo: false,
    requirementRaw,
    businessGoal: 'Controlar horas extra',
    xyAnalysis,
    context,
    materialHash: 'hash',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    archivedAt: null,
    ...overrides
  };
}

describe('Motor Determinístico de Discovery', () => {
  it('F02: distingue X (problema) de Y (solución) en caso redondeo sin confundir hipótesis con hechos', () => {
    const xy = validateAndAnalyzeXy(
      'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.',
      ''
    );
    expect(xy.isVague).toBe(false);
    expect(xy.yProposedSolution).toContain('redondear');
    expect(xy.xProblem).toContain('tolerancias');
    expect(xy.hypotheses.length).toBeGreaterThanOrEqual(2);
    expect(xy.evidence.some((e) => e.includes('Declaración literal'))).toBe(true);
    expect(xy.openQuestions.length).toBeGreaterThanOrEqual(3);
  });

  it('F15: detecta entrada vaga o genérica sin inventar hechos', () => {
    const xy = validateAndAnalyzeXy('arreglar sap', '');
    expect(xy.isVague).toBe(true);
    expect(xy.validationWarnings.length).toBeGreaterThan(0);
    expect(xy.evidence.length).toBe(0);
  });

  it('F14: reconoce patrones reporte Z, CECO, duplicados, vacaciones y retroactividad', () => {
    expect(detectDomainPattern('Hay que desarrollar un reporte Z porque los saldos no coinciden')).toBe('z_report');
    expect(detectDomainPattern('Los centros de costo CECO de EC no replican a ECP')).toBe('ceco');
    expect(detectDomainPattern('Marcaciones duplicadas en reloj biométrico')).toBe('duplicates');
    expect(detectDomainPattern('Saldos de vacaciones en IT2006 desfasados')).toBe('vacations');
    expect(detectDomainPattern('Ajuste retroactivo de nómina sobre períodos cerrados')).toBe('retroactivity');
  });

  it('F03/F04: genera preguntas adaptativas y detecta contradicciones críticas', () => {
    const c = makeBaseCase();
    const questions = buildAdaptiveQuestions(c, []);
    expect(questions.some((q) => q.id === 'Q-RND-01')).toBe(true);
    expect(questions.some((q) => q.id === 'Q-RND-02')).toBe(true);

    const answers: InterviewAnswer[] = [
      {
        id: 'a1',
        caseId: c.id,
        questionId: 'Q-RND-01',
        questionText: '¿Qué se pretende modificar?',
        layer: 'objective',
        answerType: 'option',
        answerValue: 'Alterar la hora de fichada registrada por el empleado',
        clarification: '',
        isFact: true,
        updatedAt: new Date().toISOString()
      },
      {
        id: 'a2',
        caseId: c.id,
        questionId: 'Q-RND-02',
        questionText: '¿Preservar originales?',
        layer: 'legal_constraints',
        answerType: 'option',
        answerValue: 'Sí, las marcaciones originales deben quedar intactas',
        clarification: '',
        isFact: true,
        updatedAt: new Date().toISOString()
      }
    ];

    const findings = detectFindingsAndContradictions(c, answers);
    const contradiction = findings.find((f) => f.kind === 'contradiction' && f.severity === 'critical');
    expect(contradiction).toBeDefined();

    const matched = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    const alts = generateAlternatives(c, matched, answers);
    const readiness = evaluateReadiness(c, answers, findings, alts);
    expect(readiness.canApprove).toBe(false);
    expect(readiness.status).toBe('blocked');
    expect(readiness.criticalBlockers.some((b) => b.includes('RD-04'))).toBe(true);
  });

  it('F05/F09: mantiene desconocidos explícitos y bloquea si falta release o respuestas sustantivas', () => {
    const c = makeBaseCase({
      context: {
        module: 'SAP_HCM_PT',
        product: 'SAP ECC',
        release: 'No sé',
        country: 'Argentina (AR)',
        process: '',
        knownConfig: '',
        scope: '',
        stakeholders: '',
        constraints: '',
        unknowns: []
      }
    });
    const unknowns = extractExplicitUnknowns(c.context, []);
    expect(unknowns.some((u) => u.includes('Release'))).toBe(true);

    const readiness = evaluateReadiness(c, [], [], []);
    expect(readiness.canApprove).toBe(false);
    expect(readiness.criticalBlockers.length).toBeGreaterThanOrEqual(2);
  });

  it('F06/F07/F08: prioriza Fit-to-Standard y exige justificación para desarrollo Z', () => {
    const c = makeBaseCase();
    const matched = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    expect(matched[0].code).toBe('EVD-KB-001');
    const alts = generateAlternatives(c, matched, []);
    expect(alts.find((a) => a.isRecommended)?.category).toBe('standard_config');

    const zOnly = alts.map((a) => ({
      ...a,
      isRecommended: a.category === 'extension_z',
      exceptionJustification: ''
    }));
    const readiness = evaluateReadiness(c, [], [], zOnly);
    expect(readiness.canApprove).toBe(false);
    expect(readiness.criticalBlockers.some((b) => b.includes('RD-05'))).toBe(true);

    const impact = analyzeImpact(c, []);
    expect(impact.specialistReviewsRequired.length).toBeGreaterThan(0);
    expect(impact.normativeDisclaimer).toContain('no emite certeza legal');
  });

  it('F10: cambia materialHash ante modificación de respuestas', () => {
    const c = makeBaseCase();
    const h1 = computeMaterialHash(c, [], []);
    const h2 = computeMaterialHash(
      c,
      [
        {
          id: 'a1',
          caseId: c.id,
          questionId: 'Q-RND-01',
          questionText: 't',
          layer: 'objective',
          answerType: 'option',
          answerValue: 'Aplicar tolerancia para cálculo de horas extra',
          clarification: '',
          isFact: true,
          updatedAt: '2026-12-14'
        }
      ],
      []
    );
    expect(h1).not.toBe(h2);
  });

  it('soporta módulos FI, CO, MM y SD con clasificación, catálogo Fit-to-Standard e impacto específico', () => {
    expect(detectDomainPattern('Necesitamos una sustitución contable en OB28 para derivar el centro de beneficio en asientos')).toBe('fi_accounting');
    expect(detectDomainPattern('Queremos un programa Z para prorratear costos entre centros de costo en lugar de KSV5')).toBe('co_controlling');
    expect(detectDomainPattern('Necesitamos estrategia de liberación para pedidos de compra ME21N y órdenes de compra')).toBe('mm_procurement');
    expect(detectDomainPattern('Queremos configurar un descuento escalonado con condición de precio VK11 en pedidos de venta VA01')).toBe('sd_sales');

    const fiCase = makeBaseCase();
    fiCase.context.module = 'SAP_FI';
    fiCase.requirementRaw = 'Validación contable en asientos FB60 y pagos automáticos F110 DMEE';
    const fiKb = matchKnowledgeCatalog(fiCase, INITIAL_KNOWLEDGE_CATALOG);
    expect(fiKb.some((k) => k.module === 'SAP_FI')).toBe(true);
    const fiImpact = analyzeImpact(fiCase, []);
    expect(fiImpact.payrollImpact).toContain('No aplica impacto en cálculo de nómina');
  });
});
