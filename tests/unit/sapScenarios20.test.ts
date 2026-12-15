import { describe, expect, it } from 'vitest';
import { INITIAL_KNOWLEDGE_CATALOG } from '../../src/server/data/knowledgeCatalog.js';
import {
  analyzeImpact,
  buildAdaptiveQuestions,
  detectDomainPattern,
  detectFindingsAndContradictions,
  evaluateReadiness,
  extractExplicitUnknowns,
  generateAlternatives,
  matchKnowledgeCatalog,
  validateAndAnalyzeXy
} from '../../src/server/engine/discoveryEngine.js';
import type { CaseRecord, InterviewAnswer, SapContext, SapModule } from '../../src/shared/types.js';

function buildScenarioCase(
  idx: number,
  module: SapModule,
  product: string,
  release: string,
  country: string,
  requirementRaw: string,
  businessGoal = 'Objetivo operativo validado'
): CaseRecord {
  const context: SapContext = {
    module,
    product,
    release,
    country,
    process: 'Proceso SAP',
    knownConfig: 'Config base',
    scope: 'Nómina general',
    stakeholders: 'RRHH / Payroll',
    constraints: 'Normativa local',
    unknowns: []
  };
  return {
    id: `sc-${idx}`,
    code: `SCN-${String(idx).padStart(3, '0')}`,
    title: `Escenario ${idx}`,
    status: 'in_discovery',
    isDemo: false,
    requirementRaw,
    businessGoal,
    xyAnalysis: validateAndAnalyzeXy(requirementRaw, businessGoal),
    context,
    materialHash: `h-${idx}`,
    createdAt: '2026-12-14',
    updatedAt: '2026-12-14',
    archivedAt: null
  };
}

function makeAnswer(caseId: string, questionId: string, answerValue: string, answerType: InterviewAnswer['answerType'] = 'option'): InterviewAnswer {
  return {
    id: `ans-${questionId}`,
    caseId,
    questionId,
    questionText: questionId,
    layer: 'objective',
    answerType,
    answerValue,
    clarification: '',
    isFact: answerType === 'option' || answerType === 'custom',
    updatedAt: '2026-12-14'
  };
}

describe('Auditoría: 20 Escenarios Funcionales SAP con Datos Sintéticos', () => {
  it('01. Redondeo de fichadas vs tolerancia de horas extra (SAP HCM PT)', () => {
    const c = buildScenarioCase(1, 'SAP_HCM_PT', 'SAP S/4HANA HCM', 'H4S4 2023', 'AR', 'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.');
    expect(detectDomainPattern(c.requirementRaw)).toBe('rounding');
    expect(c.xyAnalysis.yProposedSolution).toContain('redondear');
    expect(c.xyAnalysis.hypotheses.length).toBeGreaterThan(0);
  });

  it('02. Reporte Z de ausentismo / saldos de vacaciones (SAP HCM PT)', () => {
    const c = buildScenarioCase(2, 'SAP_HCM_PT', 'SAP ECC 6.0', 'EhP8', 'AR', 'Hay que desarrollar un reporte Z porque los saldos de vacaciones no coinciden.');
    expect(detectDomainPattern(c.requirementRaw)).toBe('z_report');
    const kb = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    expect(kb.some((k) => k.code === 'EVD-KB-003')).toBe(true);
  });

  it('03. Replicación de CECO entre EC y ECP', () => {
    const c = buildScenarioCase(3, 'SF_ECP', 'SuccessFactors EC + ECP', '2H 2025', 'AR', 'Los centros de costo (CECO) de Employee Central no replican a ECP.');
    expect(detectDomainPattern(c.requirementRaw)).toBe('ceco');
    const impact = analyzeImpact(c, []);
    expect(impact.ecEcpIntegration).toContain('BIB/PTP');
  });

  it('04. Duplicidad de marcaciones en relojes biométricos', () => {
    const c = buildScenarioCase(4, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2022', 'AR', 'Los relojes envían marcaciones duplicadas en IT2011 que rompen PT60.');
    expect(detectDomainPattern(c.requirementRaw)).toBe('duplicates');
    const kb = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    expect(kb.some((k) => k.code === 'EVD-KB-005')).toBe(true);
  });

  it('05. Ajuste retroactivo de nómina sobre períodos cerrados', () => {
    const c = buildScenarioCase(5, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP7', 'AR', 'Necesitamos un ajuste retroactivo de nómina por cambio de convenio sobre meses cerrados.');
    expect(detectDomainPattern(c.requirementRaw)).toBe('retroactivity');
    const impact = analyzeImpact(c, []);
    expect(impact.retroactivityImpact).toContain('Alto riesgo');
  });

  it('06. Creación de CC-nómina para bono extraordinario (T512W / IT0015)', () => {
    const c = buildScenarioCase(6, 'SAP_HCM_PY', 'SAP S/4HANA HCM', '2023', 'AR', 'Necesito crear un nuevo CC-nómina en IT0015 para pagar un bono extraordinario.');
    expect(detectDomainPattern(c.requirementRaw)).toBe('wage_type');
    const kb = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    expect(kb.some((k) => k.code === 'EVD-KB-006')).toBe(true);
  });

  it('07. Regla PCR horas extra en feriados (T510S / SCAL)', () => {
    const c = buildScenarioCase(7, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Necesito una regla PCR nueva para forzar horas extra dobles en feriados.');
    const qs = buildAdaptiveQuestions(c, []);
    expect(qs.some((q) => q.id === 'Q-TRV-PAY')).toBe(true);
  });

  it('08. Time Valuation en SuccessFactors Time Tracking', () => {
    const c = buildScenarioCase(8, 'SF_TIME_TRACKING', 'SuccessFactors Time Tracking', '2H 2025', 'CL', 'Queremos configurar tolerancias de fichadas de entrada y salida en Time Tracking.');
    const kb = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    expect(kb.some((k) => k.code === 'EVD-KB-002')).toBe(true);
    expect(kb.find((k) => k.code === 'EVD-KB-002')?.verificationStatus).toBe('inferred');
  });

  it('09. Accrual de vacaciones y prorrata en SF Time Off', () => {
    const c = buildScenarioCase(9, 'SF_TIME_OFF', 'SuccessFactors Time Off', '1H 2025', 'AR', 'Los saldos de vacaciones de ingresos recientes en Time Off no prorratean bien.');
    expect(detectDomainPattern(c.requirementRaw)).toBe('vacations');
    const kb = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    expect(kb.some((k) => k.code === 'EVD-KB-007')).toBe(true);
  });

  it('10. Contradicción crítica: alterar fichadas vs preservar originales', () => {
    const c = buildScenarioCase(10, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Necesitamos redondear fichadas de empleados en reloj.');
    const answers = [
      makeAnswer(c.id, 'Q-RND-01', 'Alterar la hora de fichada registrada por el empleado'),
      makeAnswer(c.id, 'Q-RND-02', 'Sí, las marcaciones originales deben quedar intactas')
    ];
    const findings = detectFindingsAndContradictions(c, answers);
    expect(findings.some((f) => f.kind === 'contradiction' && f.severity === 'critical')).toBe(true);
  });

  it('11. Contradicción crítica: declarar sin impacto en nómina en cambio salarial', () => {
    const c = buildScenarioCase(11, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP8', 'AR', 'Crear nuevo CC-nómina para pagar bono extraordinario con retroactividad.');
    const answers = [
      makeAnswer(c.id, 'Q-TRV-PAY', 'No impacta nómina ni valorización salarial'),
      makeAnswer(c.id, 'Q-GEN-01', 'Incumplimiento legal o convencional')
    ];
    const findings = detectFindingsAndContradictions(c, answers);
    expect(findings.some((f) => f.kind === 'contradiction' && f.title.includes('nómina'))).toBe(true);
  });

  it('12. Contradicción de arquitectura: ECC On-Premise vs SF Time Tracking', () => {
    const c = buildScenarioCase(12, 'SAP_HCM_PT', 'SAP ECC 6.0 On-Premise', 'EhP8', 'AR', 'Redondeo de fichadas en planta.');
    const answers = [makeAnswer(c.id, 'Q-RND-03', 'SuccessFactors Time Tracking licenciado y activo')];
    const findings = detectFindingsAndContradictions(c, answers);
    expect(findings.some((f) => f.kind === 'contradiction' && f.title.includes('arquitectura'))).toBe(true);
  });

  it('13. Supuesto no validado: pedir reporte Z sin evaluar transacciones estándar', () => {
    const c = buildScenarioCase(13, 'SAP_HCM_PT', 'SAP ECC 6.0', 'EhP8', 'AR', 'Desarrollar un reporte Z de ausentismos urgente.');
    const answers = [makeAnswer(c.id, 'Q-ZRP-02', 'No se evaluaron transacciones estándar aún')];
    const findings = detectFindingsAndContradictions(c, answers);
    expect(findings.some((f) => f.kind === 'assumption')).toBe(true);
  });

  it('14. Riesgo legal por no preservar marcaciones originales', () => {
    const c = buildScenarioCase(14, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Regla para redondear fichadas en planta.');
    const answers = [makeAnswer(c.id, 'Q-RND-02', 'No es requerido preservar el horario original')];
    const findings = detectFindingsAndContradictions(c, answers);
    expect(findings.some((f) => f.kind === 'risk' && f.severity === 'high')).toBe(true);
  });

  it('15. Entrada vaga o demasiado breve bloquea Readiness', () => {
    const c = buildScenarioCase(15, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'arreglar sap');
    expect(c.xyAnalysis.isVague).toBe(true);
    const readiness = evaluateReadiness(c, [], [], []);
    expect(readiness.canApprove).toBe(false);
    expect(readiness.criticalBlockers.some((b) => b.includes('RD-01'))).toBe(true);
  });

  it('16. Entrada genérica de una palabra no inventa evidencias', () => {
    const c = buildScenarioCase(16, 'SAP_OTHER', 'SAP', '2023', 'AR', 'ayuda', '');
    expect(c.xyAnalysis.isVague).toBe(true);
    expect(c.xyAnalysis.evidence.length).toBe(0);
  });

  it('17. Release desconocido ("No sé") se explicita y bloquea aprobación', () => {
    const c = buildScenarioCase(17, 'SAP_HCM_PT', 'SAP ECC', 'No sé', 'AR', 'Necesitamos regla de tolerancia de fichadas.');
    const unknowns = extractExplicitUnknowns(c.context, []);
    expect(unknowns.some((u) => u.includes('Release'))).toBe(true);
    const readiness = evaluateReadiness(c, [makeAnswer(c.id, 'Q1', 'A'), makeAnswer(c.id, 'Q2', 'B')], [], []);
    expect(readiness.canApprove).toBe(false);
  });

  it('18. País vacío se explicita como desconocido y bloquea aprobación', () => {
    const c = buildScenarioCase(18, 'SAP_HCM_PY', 'SAP ECC', 'EhP8', '', 'Necesitamos ajustar cálculo de vacaciones en nómina.');
    const unknowns = extractExplicitUnknowns(c.context, []);
    expect(unknowns.some((u) => u.includes('País'))).toBe(true);
    const readiness = evaluateReadiness(c, [], [], []);
    expect(readiness.canApprove).toBe(false);
  });

  it('19. Desarrollo Z recomendado sin justificación de excepción Fit-to-Standard bloquea aprobación', () => {
    const c = buildScenarioCase(19, 'SAP_HCM_PT', 'SAP ECC', 'EhP8', 'AR', 'Desarrollar un reporte Z de ausentismo.');
    const kb = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    const alts = generateAlternatives(c, kb, []).map((a) => ({
      ...a,
      isRecommended: a.category === 'extension_z',
      exceptionJustification: ''
    }));
    const answers = [makeAnswer(c.id, 'Q-ZRP-01', 'A'), makeAnswer(c.id, 'Q-TRV-PAY', 'No impacta nómina')];
    const readiness = evaluateReadiness(c, answers, [], alts);
    expect(readiness.canApprove).toBe(false);
    expect(readiness.criticalBlockers.some((b) => b.includes('RD-05'))).toBe(true);
  });

  it('20. Desarrollo Z CON justificación explícita de excepción habilita Readiness si no hay otros bloqueos', () => {
    const c = buildScenarioCase(20, 'SAP_HCM_PT', 'SAP ECC', 'EhP8', 'AR', 'Desarrollar un reporte Z de ausentismo.');
    const kb = matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG);
    const alts = generateAlternatives(c, kb, []).map((a) => ({
      ...a,
      isRecommended: a.category === 'extension_z',
      exceptionJustification: 'El layout legal sindical exige campos no disponibles en PT_QTA10.'
    }));
    const answers = [makeAnswer(c.id, 'Q-ZRP-01', 'A'), makeAnswer(c.id, 'Q-TRV-PAY', 'No impacta nómina')];
    const readiness = evaluateReadiness(c, answers, [], alts);
    expect(readiness.canApprove).toBe(true);
    expect(readiness.score).toBe(100);
  });
});
