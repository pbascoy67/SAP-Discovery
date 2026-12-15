import { describe, expect, it } from 'vitest';
import { INITIAL_KNOWLEDGE_CATALOG } from '../../src/server/data/knowledgeCatalog.js';
import {
  analyzeImpact,
  buildAdaptiveQuestions,
  classifyRequirement,
  detectDomainPattern,
  detectFindingsAndContradictions,
  evaluateReadiness,
  generateAlternatives,
  matchKnowledgeCatalog,
  validateAndAnalyzeXy
} from '../../src/server/engine/discoveryEngine.js';
import type { CaseRecord, InterviewAnswer, SapModule } from '../../src/shared/types.js';

function makeCase(
  id: number,
  module: SapModule,
  product: string,
  release: string,
  country: string,
  req: string,
  goal = 'Objetivo operativo'
): CaseRecord {
  const ctx = {
    module,
    product,
    release,
    country,
    process: '',
    knownConfig: '',
    scope: 'General',
    stakeholders: 'RRHH',
    constraints: 'Legal',
    unknowns: []
  };
  return {
    id: `lab-${id}`,
    code: `LAB-${String(id).padStart(3, '0')}`,
    title: `Lab ${id}`,
    status: 'in_discovery',
    isDemo: false,
    requirementRaw: req,
    businessGoal: goal,
    xyAnalysis: validateAndAnalyzeXy(req, goal, undefined, ctx),
    context: ctx,
    materialHash: `mh-${id}`,
    createdAt: '2026-12-15',
    updatedAt: '2026-12-15',
    archivedAt: null
  };
}

function ans(caseId: string, qId: string, val: string, layer: InterviewAnswer['layer'] = 'objective'): InterviewAnswer {
  return {
    id: `a-${qId}`,
    caseId,
    questionId: qId,
    questionText: qId,
    layer,
    answerType: 'option',
    answerValue: val,
    clarification: '',
    isFact: true,
    updatedAt: '2026-12-15'
  };
}

describe('Laboratorio de Inteligencia SAP (50 Casos Sintéticos + Metamórficas)', () => {
  // 1-5: Regresión del defecto semántico reportado (Programa Z + CC-nómina bono)
  it('01. Defecto reportado: programa Z + CC-nómina bono NO clasifica como vacaciones', () => {
    const req =
      'Necesitamos desarrollar un programa Z y un CC-nómina custom para pagar un bono extraordinario por única vez.';
    const c = makeCase(1, 'SAP_HCM_PY', 'SAP S/4HANA HCM', '2023', 'AR', req, 'Liquidar un bono extraordinario en el próximo ciclo.');
    expect(c.xyAnalysis.detectedDomain).toBe('wage_type');
    expect(c.xyAnalysis.xProblem.toLowerCase()).not.toContain('vacacion');
    expect(c.xyAnalysis.xProblem.toLowerCase()).not.toContain('ausentismo');
    const alts = generateAlternatives(c, matchKnowledgeCatalog(c, INITIAL_KNOWLEDGE_CATALOG), []);
    expect(alts[0].title).toContain('T512W');
  });

  it('02. Sin entrevista confirmada, Readiness NO es 100%', () => {
    const c = makeCase(2, 'SAP_HCM_PY', 'SAP S/4HANA HCM', '2023', 'AR', 'Necesitamos crear un CC-nómina para pagar un bono extraordinario.');
    const r = evaluateReadiness(c, [], [], generateAlternatives(c, [], []));
    expect(r.score).toBeLessThan(100);
    expect(r.canApprove).toBe(false);
  });

  it('03. Variación lingüística bono: gratificación extraordinaria en nómina', () => {
    const c = makeCase(3, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP8', 'AR', 'Queremos pagar una gratificación extraordinaria en la nómina de diciembre.');
    expect(c.xyAnalysis.detectedDomain).toBe('wage_type');
  });

  it('04. Variación en inglés: wage type for one-time bonus in payroll', () => {
    const c = makeCase(4, 'SF_ECP', 'Employee Central Payroll', '2H 2025', 'US', 'We need a custom wage type to pay a one-time bonus in payroll.');
    expect(c.xyAnalysis.detectedDomain).toBe('wage_type');
  });

  it('05. Variación en portugués: folha de pagamento / abono / bônus', () => {
    const c = makeCase(5, 'SAP_HCM_PY', 'SAP S/4HANA HCM', '2023', 'BR', 'Precisamos configurar um conceito na folha de pagamento para pagar um bono único.');
    expect(c.xyAnalysis.detectedDomain).toBe('wage_type');
  });

  // 6-15: Employee Central, ECP, Replicaciones, Centros de Costo
  it('06. Replicación CECO EC -> ECP estándar', () => {
    const c = makeCase(6, 'SF_ECP', 'SuccessFactors EC + ECP', '2H 2025', 'AR', 'Los centros de costo de Employee Central no replican a ECP.');
    expect(c.xyAnalysis.detectedDomain).toBe('ceco');
  });

  it('07. Error ortográfico en centro de costo ("sentro de costo / ceco")', () => {
    const c = makeCase(7, 'SF_ECP', 'SF EC + ECP', '2H 2025', 'CL', 'Falla la replicasion de ceco hacia ECP en IT0001.');
    expect(c.xyAnalysis.detectedDomain).toBe('ceco');
  });

  it('08. Distribución de costos IT0027 entre EC y ECP', () => {
    const c = makeCase(8, 'SF_ECP', 'SF EC + ECP', '2H 2025', 'MX', 'Necesitamos replicar cost distribution hacia IT0027 desde Employee Central.');
    expect(c.xyAnalysis.detectedDomain).toBe('ceco');
  });

  it('09. Cambio organizacional en EC sin impacto directo en vacaciones', () => {
    const c = makeCase(9, 'SF_EC', 'SuccessFactors Employee Central', '2H 2025', 'AR', 'Sincronización de Job Info y cost center en Employee Central.');
    expect(c.xyAnalysis.detectedDomain).toBe('ceco');
    expect(c.xyAnalysis.xProblem.toLowerCase()).not.toContain('vacacion');
  });

  it('10. Impacto EC-ECP genera revisión de especialista integración y CO', () => {
    const c = makeCase(10, 'SF_ECP', 'SF EC + ECP', '2H 2025', 'AR', 'Falla imputación contable de centros de costo en ECP.');
    const imp = analyzeImpact(c, []);
    expect(imp.specialistReviewsRequired.some((s) => s.includes('EC–ECP'))).toBe(true);
    expect(imp.specialistReviewsRequired.some((s) => s.includes('CO'))).toBe(true);
  });

  // 11-20: Time Tracking, Redondeo, Horas Extras, Duplicados
  it('11. Redondeo de fichadas en SAP HCM PT', () => {
    const c = makeCase(11, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.');
    expect(c.xyAnalysis.detectedDomain).toBe('rounding');
  });

  it('12. SuccessFactors Time Tracking grace period / time valuation', () => {
    const c = makeCase(12, 'SF_TIME_TRACKING', 'SuccessFactors Time Tracking', '2H 2025', 'AR', 'Configurar grace period y time valuation para tolerancia de horas extra.');
    expect(c.xyAnalysis.detectedDomain).toBe('rounding');
  });

  it('13. Variación regional "ponche" / reloj marcador', () => {
    const c = makeCase(13, 'SAP_HCM_PT', 'SAP ECC 6.0', 'EhP8', 'MX', 'Queremos redondear los ponches del reloj checador antes de calcular horas extra.');
    expect(c.xyAnalysis.detectedDomain).toBe('rounding');
  });

  it('14. Marcaciones duplicadas en molinete biométrico', () => {
    const c = makeCase(14, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2022', 'AR', 'Los empleados generan doble marcación por rebote de molinete en IT2011.');
    expect(c.xyAnalysis.detectedDomain).toBe('duplicates');
  });

  it('15. Horas extra dobles en feriados PCR T510S', () => {
    const c = makeCase(15, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Regla PCR para pagar horas extra al 100% en feriados nacionales.');
    expect(c.xyAnalysis.detectedDomain).toBe('rounding');
  });

  // 16-25: Vacaciones, Time Off, Retroactividad, Reportes Z
  it('16. Saldos de vacaciones IT2006 / PT60', () => {
    const c = makeCase(16, 'SAP_HCM_PT', 'SAP ECC 6.0', 'EhP8', 'AR', 'Los saldos de vacaciones en IT2006 no descuentan los días cargados en IT2001.');
    expect(c.xyAnalysis.detectedDomain).toBe('vacations');
  });

  it('17. Error ortográfico "vacasiones" y "ausensias"', () => {
    const c = makeCase(17, 'SF_TIME_OFF', 'SuccessFactors Time Off', '1H 2025', 'AR', 'Las vacasiones y ausensias no prorratean en Time Off.');
    expect(c.xyAnalysis.detectedDomain).toBe('vacations');
  });

  it('18. Reporte Z de vacaciones', () => {
    const c = makeCase(18, 'SAP_HCM_PT', 'SAP ECC 6.0', 'EhP8', 'AR', 'Hay que desarrollar un reporte Z porque los saldos de vacaciones no coinciden.');
    expect(c.xyAnalysis.detectedDomain).toBe('z_report');
    expect(c.xyAnalysis.xProblem.toLowerCase()).toContain('vacaciones');
  });

  it('19. Reporte Z genérico SIN mención de vacaciones NO inventa vacaciones', () => {
    const c = makeCase(19, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP8', 'AR', 'Hay que desarrollar un reporte Z para auditoría de datos maestros.');
    expect(c.xyAnalysis.detectedDomain).toBe('z_report');
    expect(c.xyAnalysis.xProblem.toLowerCase()).not.toContain('vacacion');
  });

  it('20. Ajuste retroactivo en nómina cerrada', () => {
    const c = makeCase(20, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP7', 'AR', 'Ajuste retroactivo de sueldos sobre períodos cerrados por paritaria.');
    expect(c.xyAnalysis.detectedDomain).toBe('retroactivity');
  });

  // 21-30: Contradicciones, Ambiguos, Fuera de dominio, Multi-módulo
  it('21. Fuera de dominio SAP: impresora / wifi', () => {
    const c = makeCase(21, 'SAP_OTHER', 'N/A', 'N/A', 'AR', 'Necesitamos configurar una impresora wifi y cambiar el toner en recepción.');
    expect(c.xyAnalysis.isOutOfDomain).toBe(true);
    expect(c.xyAnalysis.detectedDomain).toBe('out_of_domain');
    const r = evaluateReadiness(c, [ans(c.id, 'Q1', 'A'), ans(c.id, 'Q2', 'B')], [], []);
    expect(r.canApprove).toBe(false);
    expect(r.criticalBlockers.some((b) => b.includes('fuera del dominio'))).toBe(true);
  });

  it('22. Fuera de dominio SAP: CRM Salesforce / WordPress', () => {
    const c = makeCase(22, 'SAP_OTHER', 'N/A', 'N/A', 'AR', 'Queremos integrar un plugin de WordPress con CRM Salesforce.');
    expect(c.xyAnalysis.isOutOfDomain).toBe(true);
  });

  it('23. Multi-módulo: EC + ECP + Bono + Retroactividad', () => {
    const req = 'Pagar un bono extraordinario desde Employee Central hacia ECP con ajuste retroactivo.';
    const res = classifyRequirement(req);
    expect(res.primary).toBe('wage_type');
    expect(res.secondary).toContain('retroactivity');
  });

  it('24. Contradicción: sin impacto en nómina vs pago de bono', () => {
    const c = makeCase(24, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP8', 'AR', 'Crear CC-nómina para pagar bono extraordinario.');
    const findings = detectFindingsAndContradictions(c, [ans(c.id, 'Q-TRV-PAY', 'No impacta nómina ni valorización salarial', 'integration_impact')]);
    expect(findings.some((f) => f.kind === 'contradiction')).toBe(true);
  });

  it('25. Contradicción: alterar marcación vs preservar originales', () => {
    const c = makeCase(25, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Regla para redondear fichadas.');
    const findings = detectFindingsAndContradictions(c, [
      ans(c.id, 'Q-RND-01', 'Alterar la hora de fichada registrada por el empleado'),
      ans(c.id, 'Q-RND-02', 'Sí, las marcaciones originales deben quedar intactas', 'legal_constraints')
    ]);
    expect(findings.some((f) => f.kind === 'contradiction' && f.severity === 'critical')).toBe(true);
  });

  it('26. Contradicción: ECC On-Premise vs SF Time Tracking', () => {
    const c = makeCase(26, 'SAP_HCM_PT', 'SAP ECC 6.0 On-Premise', 'EhP8', 'AR', 'Tolerancia de fichadas.');
    const findings = detectFindingsAndContradictions(c, [ans(c.id, 'Q-RND-03', 'SuccessFactors Time Tracking licenciado y activo', 'sap_config')]);
    expect(findings.some((f) => f.kind === 'contradiction')).toBe(true);
  });

  it('27. Requerimiento ambiguo corto', () => {
    const c = makeCase(27, 'SAP_OTHER', 'SAP', '2023', 'AR', 'ver tema sap', '');
    expect(c.xyAnalysis.isVague).toBe(true);
  });

  it('28. Diferencia hechos, hipótesis, inferencias y pendientes', () => {
    const c = makeCase(28, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Regla para redondear fichadas en planta.');
    const f = detectFindingsAndContradictions(c, [
      { ...ans(c.id, 'Q-RND-01', 'No sé'), answerType: 'unknown', isFact: false }
    ]);
    expect(f.some((x) => x.kind === 'fact')).toBe(true);
    expect(f.some((x) => x.kind === 'hypothesis')).toBe(true);
    expect(f.some((x) => x.kind === 'inference')).toBe(true);
    expect(f.some((x) => x.kind === 'pending_info')).toBe(true);
  });

  // 29-35: Pruebas Metamórficas (reformulación mantiene clasificación consistente)
  it('29. Metamórfica 1: Redondeo de fichadas en 3 reformulaciones', () => {
    const r1 = detectDomainPattern('Necesitamos redondear las fichadas de los empleados.');
    const r2 = detectDomainPattern('Se requiere tolerancia en las marcaciones del reloj para horas extra.');
    const r3 = detectDomainPattern('Aplicar margen de redondeo al clock-in y clock-out de planta.');
    expect(r1).toBe('rounding');
    expect(r2).toBe('rounding');
    expect(r3).toBe('rounding');
  });

  it('30. Metamórfica 2: Bono / CC-nómina en 3 reformulaciones', () => {
    const r1 = detectDomainPattern('Desarrollar un programa Z y CC-nómina para pagar un bono único.');
    const r2 = detectDomainPattern('Crear concepto salarial extraordinario en nómina para liquidar premio.');
    const r3 = detectDomainPattern('Parametrizar wage type adicional en IT0015 para pago de bono.');
    expect(r1).toBe('wage_type');
    expect(r2).toBe('wage_type');
    expect(r3).toBe('wage_type');
  });

  it('31. Metamórfica 3: Replicación CECO en 3 reformulaciones', () => {
    const r1 = detectDomainPattern('Los centros de costo de EC no llegan a ECP.');
    const r2 = detectDomainPattern('Fallo de replicación de CECO hacia IT0001 en Employee Central Payroll.');
    const r3 = detectDomainPattern('Error en mapeo PAOCFEC_KMAPCOSC de cost center.');
    expect(r1).toBe('ceco');
    expect(r2).toBe('ceco');
    expect(r3).toBe('ceco');
  });

  it('32. Metamórfica 4: Duplicidad de marcaciones en 2 reformulaciones', () => {
    const r1 = detectDomainPattern('Marcaciones duplicadas en el reloj biométrico.');
    const r2 = detectDomainPattern('Doble fichada por rebote en el molinete de acceso.');
    expect(r1).toBe('duplicates');
    expect(r2).toBe('duplicates');
  });

  // 33-50: Cobertura extendida de casos sintéticos y reglas de negocio
  const extraCases: Array<[number, SapModule, string, string, string, string]> = [
    [33, 'SAP_HCM_PY', 'SAP S/4HANA HCM', '2023', 'AR', 'Liquidar bono por única vez sin desarrollo Z.', 'wage_type'],
    [34, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP8', 'AR', 'Crear concepto no remunerativo en T512W para viáticos.', 'wage_type'],
    [35, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP8', 'CL', 'Ajuste retroactivo de gratificación legal en períodos cerrados.', 'retroactivity'],
    [36, 'SF_ECP', 'SF EC + ECP', '2H 2025', 'BR', 'Errores de retroactividad en IT0003 durante replicación ECP.', 'retroactivity'],
    [37, 'SF_TIME_OFF', 'SF Time Off', '2H 2025', 'AR', 'Saldos de vacaciones negativos en Time Off para personal mensual.', 'vacations'],
    [38, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Contingentes de ausentismo IT2006 no actualizan en PT60.', 'vacations'],
    [39, 'SF_TIME_TRACKING', 'SF Time Tracking', '2H 2025', 'ES', 'Tolerancias de entrada en Time Tracking para turnos rotativos.', 'rounding'],
    [40, 'SAP_HCM_PT', 'SAP ECC 6.0', 'EhP8', 'AR', 'Marcaciones repetidas en interfaz T705B de molinetes.', 'duplicates'],
    [41, 'SF_EC', 'SF Employee Central', '2H 2025', 'AR', 'Validar centro de costo antes de replicar a nómina.', 'ceco'],
    [42, 'SAP_HCM_PY', 'SAP S/4HANA HCM', '2023', 'AR', 'Reporte Z para listar recibos sin detalle de vacaciones.', 'z_report'],
    [43, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Reporte Z porque los saldos de vacaciones no coinciden.', 'z_report'],
    [44, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP8', 'AR', 'Pagar adicional por título universitario en IT0014.', 'wage_type'],
    [45, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Redondeo de horas extra en esquema TM04.', 'rounding'],
    [46, 'SF_ECP', 'SF EC + ECP', '2H 2025', 'AR', 'Imputación contable múltiple de centros de costo en IT0027.', 'ceco'],
    [47, 'SAP_HCM_PY', 'SAP ECC 6.0', 'EhP7', 'AR', 'Recálculo retroactivo por aumento retroactivo de convenio.', 'retroactivity'],
    [48, 'SAP_HCM_PT', 'SAP S/4HANA HCM', '2023', 'AR', 'Doble fichada en menos de 1 minuto al ingresar a planta.', 'duplicates'],
    [49, 'SF_TIME_OFF', 'SF Time Off', '1H 2025', 'MX', 'Regla de accrual de vacaciones por antigüedad en Time Off.', 'vacations'],
    [50, 'SAP_OTHER', 'N/A', 'N/A', 'AR', 'Soporte de impresora térmica y cambio de tóner en oficina.', 'out_of_domain']
  ];

  for (const [id, mod, prod, rel, ctry, req, expected] of extraCases) {
    it(`${id}. Escenario sintético (${expected}): "${req.slice(0, 48)}..."`, () => {
      const c = makeCase(id, mod, prod, rel, ctry, req);
      expect(c.xyAnalysis.detectedDomain).toBe(expected);
      const qs = buildAdaptiveQuestions(c, []);
      expect(qs.length).toBeGreaterThan(0);
    });
  }
});
