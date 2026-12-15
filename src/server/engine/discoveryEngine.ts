import crypto from 'node:crypto';
import type {
  Alternative,
  CaseRecord,
  Finding,
  FunctionalSpec,
  ImpactAnalysis,
  InterviewAnswer,
  InterviewQuestion,
  KnowledgeCatalogItem,
  ReadinessCriterion,
  ReadinessReport,
  ReviewRecord,
  SapContext,
  SapModule,
  UatScenario,
  XyAnalysis
} from '../../shared/types.js';

export const READINESS_RULE_VERSION = '1.0.0';

export type DomainPattern =
  | 'rounding'
  | 'z_report'
  | 'ceco'
  | 'duplicates'
  | 'vacations'
  | 'retroactivity'
  | 'wage_type'
  | 'generic';

export function detectDomainPattern(text: string, context?: Partial<SapContext>): DomainPattern {
  const norm = `${text} ${context?.process || ''} ${context?.knownConfig || ''}`.toLowerCase();
  if (/(redonde|fichada|tolerancia|marcaci[oó]n|reloj|puntualidad)/.test(norm)) {
    if (/(duplicad|doble marcaci|rebote|repetid)/.test(norm)) return 'duplicates';
    return 'rounding';
  }
  if (/(duplicad|doble marcaci|rebote)/.test(norm)) return 'duplicates';
  if (/(ceco|centro de costo|cost center|paocfec|it0027)/.test(norm)) return 'ceco';
  if (/(vacacion|contingente|it2006|saldo|ausentismo)/.test(norm) && !/(reporte z|listado z|abap z)/.test(norm)) {
    return 'vacations';
  }
  if (/(reporte z|informe z|programa z|listado z|desarrollar un reporte)/.test(norm)) return 'z_report';
  if (/(retroactiv|it0003|diferencia retro|ajuste retro)/.test(norm)) return 'retroactivity';
  if (/(cc-n[oó]mina|cc nomina|wage type|bono|it0015|t512w)/.test(norm)) return 'wage_type';
  if (/(vacacion|contingente|it2006)/.test(norm)) return 'vacations';
  return 'generic';
}

export function validateAndAnalyzeXy(
  requirementRaw: string,
  businessGoal: string,
  existingXy?: Partial<XyAnalysis>
): XyAnalysis {
  const clean = requirementRaw.trim();
  const warnings: string[] = [];

  const genericOnly = /^(necesito un cambio|arreglar sap|hacer algo|ver tema sap|reporte|ayuda|test|prueba)$/i.test(
    clean
  );
  const isVague = clean.length < 18 || genericOnly || clean.split(/\s+/).length < 4;

  if (isVague) {
    warnings.push(
      'El requerimiento inicial es demasiado breve o vago para identificar un problema de negocio verificable.'
    );
  }

  const pattern = detectDomainPattern(clean);
  let xProblem = existingXy?.xProblem?.trim() || '';
  let yProposedSolution = existingXy?.yProposedSolution?.trim() || '';

  if (!yProposedSolution) {
    yProposedSolution = clean;
  }

  const evidence: string[] = [];
  const hypotheses: string[] = [];
  const openQuestions: string[] = [];

  if (!isVague) {
    evidence.push(`Declaración literal del solicitante: "${clean}"`);
  }
  if (businessGoal.trim()) {
    evidence.push(`Objetivo de negocio declarado: "${businessGoal.trim()}"`);
  } else {
    openQuestions.push('¿Cuál es el objetivo de negocio medible que motiva esta solicitud?');
  }

  if (pattern === 'rounding') {
    if (!xProblem) {
      xProblem =
        'Por confirmar: posible necesidad de gestionar tolerancias de entrada/salida, cálculo de horas extra o control de puntualidad sin alterar el registro real.';
    }
    hypotheses.push(
      'Hipótesis XY: El usuario propone "redondear fichadas" (Y), pero el problema real (X) suele ser tolerancia para horas extra o liquidación de llegadas tarde.'
    );
    hypotheses.push(
      'Hipótesis técnica: La disponibilidad de valoración/redondeo depende del release y esquema vigente (TM00/TM04 o SF Time Tracking); no se asume disponible sin evidencia.'
    );
    openQuestions.push(
      '¿Qué se pretende cambiar exactamente: cálculo de horas extra, descuentos por tardanza o visualización?',
      '¿Deben preservarse intactas las fichadas originales (IT2011 / Time Recording) por auditoría legal?',
      '¿Qué release SAP y esquema/perfil de tiempos existe hoy en el mandante?'
    );
  } else if (pattern === 'z_report') {
    if (!xProblem) {
      xProblem =
        'Por confirmar: falta de visibilidad o conciliación en saldos de ausentismo/vacaciones respecto a una referencia esperada.';
    }
    hypotheses.push(
      'Hipótesis XY: Se solicita un reporte Z (Y), cuando podría tratarse de un desfase de configuración PT60/IT2006 o cobertura por reporte estándar (PT_QTA10 / PT_BAL00).'
    );
    openQuestions.push(
      '¿Contra qué fuente concreta están comparando el dato cuando indican que no coincide?',
      '¿Se validaron previamente las transacciones estándar PT_QTA10, PT_BAL00 o Ad Hoc Query?'
    );
  } else if (pattern === 'ceco') {
    if (!xProblem) {
      xProblem =
        'Por confirmar: desalineación o fallo de imputación contable de Centros de Costo entre Employee Central y Employee Central Payroll.';
    }
    hypotheses.push(
      'Hipótesis: El desvío puede originarse en el mapeo PAOCFEC_KMAPCOSC, fechas de vigencia en IT0001/IT0027 o ausencia del CECO en Finance (CSKS).'
    );
    openQuestions.push(
      '¿El CECO ya existe y está activo en Finance (SAP CO/CSKS) para la sociedad y fechas involucradas?',
      '¿Afecta a empleados activos con nómina cerrada (impacto retroactivo)?'
    );
  } else if (pattern === 'duplicates') {
    if (!xProblem) {
      xProblem =
        'Por confirmar: errores en evaluación de tiempos o pares incompletos causados por múltiples marcaciones consecutivas en relojes/molinetes.';
    }
    hypotheses.push(
      'Hipótesis: Puede resolverse mediante ventana mínima entre marcaciones en subsistema/T705B antes de desarrollar filtros custom.'
    );
    openQuestions.push(
      '¿Las marcaciones duplicadas ocurren en segundos (rebote de molinete) o en distintos momentos del turno?',
      '¿Deben conservarse en IT2011 con indicador de ignorada o filtrarse en interfaz?'
    );
  } else if (pattern === 'vacations') {
    if (!xProblem) {
      xProblem =
        'Por confirmar: inconsistencia en devengamiento, descuento o visualización de contingentes de vacaciones (IT2006 / Time Off).';
    }
    hypotheses.push(
      'Hipótesis: Posible desfase entre IT2001/IT2006, ejecución de PT60 o reglas de devengamiento por antigüedad/convenio.'
    );
    openQuestions.push(
      '¿El desvío afecta a todos los convenios o solo a ingresos recientes/reingresos?'
    );
  } else if (pattern === 'retroactivity') {
    if (!xProblem) {
      xProblem =
        'Por confirmar: impacto de cambios retroactivos en cálculo de nómina o tiempos sobre períodos ya liquidados.';
    }
    hypotheses.push(
      'Hipótesis: Requiere control de fecha más temprana de retroactividad (IT0003) y validación de diferencias con cierre contable/legal.'
    );
    openQuestions.push(
      '¿Cuál es el alcance temporal hacia atrás y si existen declaraciones legales ya presentadas?'
    );
  } else if (pattern === 'wage_type') {
    if (!xProblem) {
      xProblem =
        'Por confirmar: necesidad de liquidar o reportar un concepto salarial verificando primero modelos estándar en T512W.';
    }
    hypotheses.push(
      'Hipótesis: La copia de un CC-nómina modelo estándar suele cubrir el requisito configurando clases de tratamiento y acumulación sin ABAP.'
    );
    openQuestions.push(
      '¿El concepto es remunerativo/no remunerativo y cómo impacta en SAC, Ganancias o aportes?'
    );
  } else {
    if (!xProblem) {
      xProblem = isVague
        ? 'No determinado aún: se requiere precisar el problema operativo o de negocio.'
        : 'Por confirmar mediante entrevista adaptativa: problema operativo subyacente a la solicitud.';
    }
    hypotheses.push(
      'Hipótesis inicial: Validar cobertura estándar SAP antes de considerar ampliaciones Z.'
    );
    openQuestions.push(
      '¿Qué proceso de negocio falla hoy y cuál es el impacto cuantitativo o normativo?'
    );
  }

  return {
    xProblem,
    yProposedSolution,
    evidence,
    hypotheses,
    openQuestions,
    isVague,
    validationWarnings: warnings
  };
}

export function buildAdaptiveQuestions(
  caseRecord: CaseRecord,
  answers: InterviewAnswer[]
): InterviewQuestion[] {
  const pattern = detectDomainPattern(caseRecord.requirementRaw, caseRecord.context);
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  const isEcOrEcp =
    caseRecord.context.module === 'SF_EC' ||
    caseRecord.context.module === 'SF_ECP' ||
    caseRecord.context.module === 'SF_TIME_OFF' ||
    caseRecord.context.module === 'SF_TIME_TRACKING';

  const questions: InterviewQuestion[] = [];

  if (pattern === 'rounding') {
    questions.push(
      {
        id: 'Q-RND-01',
        layer: 'objective',
        layerLabel: 'Objetivo Operativo',
        text: '¿Qué se pretende modificar exactamente con el redondeo solicitado?',
        rationale: 'Permite separar la solución propuesta (Y: redondear) de la necesidad real (X: tolerancia o cálculo).',
        allowUnknown: true,
        allowNotApplicable: false,
        options: [
          {
            id: 'overtime_tolerance',
            label: 'Aplicar tolerancia para cálculo de horas extra',
            description: 'Evitar pagar minutos marginales antes/después del turno como hora extra.',
            impliesFact: 'El objetivo real es controlar umbrales de horas extra, no alterar fichadas.'
          },
          {
            id: 'tardiness_grace',
            label: 'Dar margen de tolerancia en llegadas tarde',
            description: 'No descontar ni penalizar llegadas dentro de una ventana de minutos.',
            impliesFact: 'El objetivo real es tolerancia de puntualidad en el ingreso.'
          },
          {
            id: 'modify_raw_punch',
            label: 'Alterar la hora de fichada registrada por el empleado',
            description: 'Modificar directamente el dato capturado en el reloj o portal.',
            impliesFact: 'Se pretende alterar la marcación original.'
          }
        ]
      },
      {
        id: 'Q-RND-02',
        layer: 'legal_constraints',
        layerLabel: 'Restricciones Legales / Convenio',
        text: '¿Deben preservarse intactas las fichadas originales para auditoría o inspección laboral?',
        rationale: 'Alterar marcaciones crudas suele generar incumplimiento laboral y pérdida de trazabilidad.',
        allowUnknown: true,
        allowNotApplicable: false,
        options: [
          {
            id: 'preserve_originals',
            label: 'Sí, las marcaciones originales deben quedar intactas',
            description: 'El registro bruto (IT2011 / Time Recording) es inmutable para auditoría.',
            impliesFact: 'Obligatorio preservar fichadas originales sin alteración.'
          },
          {
            id: 'no_preservation_needed',
            label: 'No es requerido preservar el horario original',
            description: 'Solo interesa el valor redondeado final.',
            impliesFact: 'El solicitante indica no requerir preservación de fichadas originales (requiere validación legal).'
          }
        ]
      },
      {
        id: 'Q-RND-03',
        layer: 'sap_config',
        layerLabel: 'Configuración Actual en SAP',
        text: '¿Qué esquema o motor de evaluación de tiempos está activo actualmente?',
        rationale: 'No se puede asumir disponibilidad de tablas V_T559R o Time Valuation sin conocer el producto/release.',
        allowUnknown: true,
        allowNotApplicable: false,
        options: [
          {
            id: 'tm00_tm04',
            label: 'SAP HCM PT con evaluación de tiempos (TM00 / TM04 / PT60)',
            description: 'Evaluación positiva o negativa con tablas IMG estándar.',
            impliesFact: 'Cliente opera evaluación de tiempos SAP HCM (PT60).'
          },
          {
            id: 'sf_time_tracking',
            label: 'SuccessFactors Time Tracking licenciado y activo',
            description: 'Uso de Time Valuation Profiles en nube.',
            impliesFact: 'Cliente cuenta con SuccessFactors Time Tracking activo.'
          },
          {
            id: 'external_calc',
            label: 'Cálculo externo en reloj/middleware antes de SAP',
            description: 'SAP solo recibe horas ya calculadas en IT2010.',
            impliesFact: 'Las horas se calculan fuera de SAP y entran por IT2010.'
          }
        ]
      }
    );
  } else if (pattern === 'z_report' || pattern === 'vacations') {
    questions.push(
      {
        id: 'Q-ZRP-01',
        layer: 'objective',
        layerLabel: 'Objetivo Operativo',
        text: '¿Contra qué referencia concreta están comparando cuando detectan que los datos o saldos no coinciden?',
        rationale: 'Evita construir un reporte Z si el origen es un desfase de actualización o lectura de infotipo.',
        allowUnknown: true,
        allowNotApplicable: false,
        options: [
          {
            id: 'portal_vs_pa20',
            label: 'Diferencia entre portal de autogestión y PA20 (IT2006 / IT2001)',
            description: 'El empleado ve un saldo distinto al registrado en el backend.',
            impliesFact: 'Desfase entre visualización en portal y contingente IT2006.'
          },
          {
            id: 'legal_theoretical',
            label: 'Diferencia contra días teóricos por antigüedad o convenio',
            description: 'El cálculo de devengamiento no coincide con la escala legal.',
            impliesFact: 'Desvío en regla de generación/prorrateo de contingentes.'
          },
          {
            id: 'audit_export',
            label: 'Necesidad de consolidado periódico para auditoría o RRHH',
            description: 'Se requiere cruce masivo de ausentismos y saldos.',
            impliesFact: 'Requerimiento de reporte consolidado periódico.'
          }
        ]
      },
      {
        id: 'Q-ZRP-02',
        layer: 'sap_config',
        layerLabel: 'Configuración Actual en SAP',
        text: '¿Se evaluaron previamente los reportes estándar PT_QTA10, PT_BAL00 o Ad Hoc Query?',
        rationale: 'Cumple el principio Fit-to-Standard antes de aprobar desarrollo ABAP Z.',
        allowUnknown: true,
        allowNotApplicable: true,
        options: [
          {
            id: 'not_evaluated',
            label: 'No se evaluaron transacciones estándar aún',
            description: 'El usuario pidió directamente un reporte Z.',
            impliesFact: 'No se ha realizado verificación Fit-to-Standard de reportes existentes.'
          },
          {
            id: 'evaluated_insufficient',
            label: 'Sí se evaluaron, pero no cubren campos clave requeridos',
            description: 'Faltan cruces específicos o layout legal obligatorio.',
            impliesFact: 'Reportes estándar evaluados y declarados insuficientes.'
          }
        ]
      }
    );
  } else if (pattern === 'ceco') {
    questions.push(
      {
        id: 'Q-CECO-01',
        layer: 'integration_impact',
        layerLabel: 'Integración EC–ECP y Finanzas',
        text: '¿El Centro de Costo (CECO) ya existe activo en SAP Finance (CSKS) para la sociedad y fechas requeridas?',
        rationale: 'La replicación EC->ECP falla si el objeto de costo no está creado o vigente en CO.',
        allowUnknown: true,
        allowNotApplicable: false,
        options: [
          {
            id: 'csks_active',
            label: 'Sí, está creado y vigente en CSKS',
            description: 'Validado con el equipo de Controlling/Finanzas.',
            impliesFact: 'CECO vigente en SAP Finance (CSKS).'
          },
          {
            id: 'csks_missing',
            label: 'No existe o tiene bloqueo de contabilización en Finanzas',
            description: 'Falta alta o extensión de validez en CO.',
            impliesFact: 'CECO no disponible o bloqueado en SAP Finance.'
          }
        ]
      },
      {
        id: 'Q-CECO-02',
        layer: 'sap_config',
        layerLabel: 'Configuración Actual en SAP',
        text: '¿La asignación es única en IT0001 o requiere distribución porcentual en IT0027?',
        rationale: 'Define si la replicación estándar BIB/PTP cubre el caso sin ampliaciones.',
        allowUnknown: true,
        allowNotApplicable: false,
        options: [
          {
            id: 'single_it0001',
            label: 'Imputación única en posición / IT0001',
            description: '100% a un centro de costo.',
            impliesFact: 'Imputación simple a un único CECO en IT0001.'
          },
          {
            id: 'split_it0027',
            label: 'Distribución múltiple por porcentajes (IT0027)',
            description: 'Requiere replicación de Cost Distribution desde EC.',
            impliesFact: 'Requiere distribución de costos en IT0027.'
          }
        ]
      }
    );
  } else if (pattern === 'duplicates') {
    questions.push({
      id: 'Q-DUP-01',
      layer: 'sap_config',
      layerLabel: 'Configuración Actual en SAP',
      text: '¿Qué ventana de tiempo separa las marcaciones duplicadas?',
      rationale: 'Permite determinar si aplica filtro estándar de rebote en subsistema/T705B.',
      allowUnknown: true,
      allowNotApplicable: false,
      options: [
        {
          id: 'bounce_seconds',
          label: 'Segundos o menos de 2 minutos (rebote de molinete)',
          description: 'Doble lectura involuntaria del empleado.',
          impliesFact: 'Duplicidad por rebote inmediato de lector.'
        },
        {
          id: 'different_moments',
          label: 'Varios minutos u horas (marcaciones intermedias / errores de carga)',
          description: 'Requiere análisis de pares en PT80 / IT2011.',
          impliesFact: 'Duplicidad no atribuible a rebote inmediato.'
        }
      ]
    });
  } else if (pattern === 'retroactivity') {
    questions.push({
      id: 'Q-RET-01',
      layer: 'legal_constraints',
      layerLabel: 'Restricciones Legales / Nómina',
      text: '¿Los períodos afectados tienen nómina cerrada y declaraciones legales presentadas?',
      rationale: 'La retroactividad sobre períodos cerrados impacta contabilización FI y declaraciones impositivas.',
      allowUnknown: true,
      allowNotApplicable: false,
      options: [
        {
          id: 'closed_declared',
          label: 'Sí, períodos cerrados con presentaciones legales emitidas',
          description: 'Exige evaluación de recálculo retroactivo vs ajuste en período actual.',
          impliesFact: 'Períodos cerrados con impacto contable y fiscal.'
        },
        {
          id: 'open_period',
          label: 'No, corresponde al período abierto en curso',
          description: 'Menor riesgo de retroactividad.',
          impliesFact: 'Afecta únicamente período abierto en curso.'
        }
      ]
    });
  } else {
    questions.push({
      id: 'Q-GEN-01',
      layer: 'objective',
      layerLabel: 'Objetivo Operativo',
      text: '¿Cuál es el impacto operativo concreto si este requerimiento no se implementa?',
      rationale: 'Ayuda a priorizar y evitar desarrollos sin valor de negocio claro.',
      allowUnknown: true,
      allowNotApplicable: false,
      options: [
        {
          id: 'legal_compliance',
          label: 'Incumplimiento legal o convencional',
          description: 'Riesgo normativo o sindical directo.',
          impliesFact: 'Motivación de cumplimiento legal o de convenio.'
        },
        {
          id: 'manual_rework',
          label: 'Retrabajo manual significativo en cada ciclo',
          description: 'Carga operativa recurrente en RRHH/Nómina.',
          impliesFact: 'Motivación por eficiencia operativa y reducción de errores manuales.'
        },
        {
          id: 'reporting_visibility',
          label: 'Falta de visibilidad o control de gestión',
          description: 'Necesidad analítica o de auditoría.',
          impliesFact: 'Motivación de control y visibilidad.'
        }
      ]
    });
  }

  // Pregunta transversal sobre impacto en nómina / retroactividad (adaptativa: no se repite si ya hay respuesta en Q-RET-01)
  if (!answerMap.has('Q-RET-01')) {
    questions.push({
      id: 'Q-TRV-PAY',
      layer: 'integration_impact',
      layerLabel: 'Impacto en Nómina y Retroactividad',
      text: '¿El cambio afecta conceptos de pago, valorización de horas o períodos ya liquidados?',
      rationale: 'Determina si se requiere revisión de especialista PY y pruebas de retroactividad.',
      allowUnknown: true,
      allowNotApplicable: true,
      options: [
        {
          id: 'impacts_payroll_retro',
          label: 'Sí, impacta nómina y puede generar retroactividad',
          description: 'Afecta resultados de cluster PY o diferencias retroactivas.',
          impliesFact: 'Impacto confirmado en nómina y retroactividad.'
        },
        {
          id: 'impacts_payroll_current',
          label: 'Impacta nómina solo hacia adelante (sin retroactividad)',
          description: 'Aplicable desde el próximo período abierto.',
          impliesFact: 'Impacto en nómina únicamente prospectivo.'
        },
        {
          id: 'no_payroll_impact',
          label: 'No impacta nómina ni valorización salarial',
          description: 'Solo visualización, reporte o gestión operativa.',
          impliesFact: 'El solicitante declara ausencia de impacto en nómina.'
        }
      ]
    });
  }

  // Pregunta adaptativa EC-ECP solo si el contexto es cloud/híbrido o si no se descartó integración
  if (isEcOrEcp || caseRecord.context.module === 'SAP_OTHER') {
    questions.push({
      id: 'Q-TRV-ECECP',
      layer: 'integration_impact',
      layerLabel: 'Integración EC–ECP',
      text: '¿Existe replicación activa entre SuccessFactors Employee Central y Employee Central Payroll (ECP)?',
      rationale: 'Cambios en campos maestros o tiempos pueden romper la replicación BIB/PTP.',
      allowUnknown: true,
      allowNotApplicable: true,
      options: [
        {
          id: 'bib_active',
          label: 'Sí, replicación estándar BIB / PTP activa',
          description: 'Los datos maestros o ausentismos viajan de EC a ECP.',
          impliesFact: 'Integración EC-ECP activa mediante BIB/PTP.'
        },
        {
          id: 'no_ecp',
          label: 'No aplica integración EC-ECP en este alcance',
          description: 'Operación aislada en un único sistema.',
          impliesFact: 'Sin integración EC-ECP en el alcance.'
        }
      ]
    });
  }

  // Pregunta de alcance/población si no se definió scope en el contexto
  if (!caseRecord.context.scope || caseRecord.context.scope.trim().toLowerCase() === 'no sé') {
    questions.push({
      id: 'Q-TRV-SCOPE',
      layer: 'sap_config',
      layerLabel: 'Alcance Organizativo',
      text: '¿A qué colectivo de empleados o sociedades aplica este requerimiento?',
      rationale: 'Evita aplicar reglas globales cuando solo corresponde a un convenio o área de personal.',
      allowUnknown: true,
      allowNotApplicable: false,
      options: [
        {
          id: 'all_employees',
          label: 'Toda la nómina / todas las sociedades',
          description: 'Regla transversal de compañía.',
          impliesFact: 'Alcance transversal a toda la compañía.'
        },
        {
          id: 'specific_union',
          label: 'Solo un convenio, planta o área de personal específica',
          description: 'Requiere segmentación por subárea o agrupación de personal.',
          impliesFact: 'Alcance acotado a un colectivo o convenio específico.'
        }
      ]
    });
  }

  return questions;
}

export function detectFindingsAndContradictions(
  caseRecord: CaseRecord,
  answers: InterviewAnswer[]
): Finding[] {
  const now = new Date().toISOString();
  const findings: Finding[] = [];
  let seq = 1;
  const nextCode = () => `FND-${String(seq++).padStart(3, '0')}`;

  const byQ = new Map(answers.map((a) => [a.questionId, a]));

  // Separar hechos vs hipótesis del análisis XY
  for (const ev of caseRecord.xyAnalysis.evidence) {
    findings.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: nextCode(),
      kind: 'fact',
      title: 'Evidencia declarada',
      description: ev,
      sourceRef: caseRecord.code,
      severity: 'low',
      createdAt: now
    });
  }

  for (const hyp of caseRecord.xyAnalysis.hypotheses) {
    findings.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: nextCode(),
      kind: 'hypothesis',
      title: 'Hipótesis de trabajo (por validar)',
      description: hyp,
      sourceRef: caseRecord.code,
      severity: 'medium',
      createdAt: now
    });
  }

  // Hechos y desconocidos desde la entrevista
  for (const ans of answers) {
    if (ans.answerType === 'unknown') {
      findings.push({
        id: crypto.randomUUID(),
        caseId: caseRecord.id,
        code: nextCode(),
        kind: 'assumption',
        title: `Dato desconocido en ${ans.questionId}`,
        description: `El consultor/usuario indicó "No sé" ante: "${ans.questionText}". Se mantiene como incógnita abierta.`,
        sourceRef: ans.questionId,
        severity: 'high',
        createdAt: now
      });
    } else if (ans.answerType !== 'not_applicable' && ans.isFact) {
      findings.push({
        id: crypto.randomUUID(),
        caseId: caseRecord.id,
        code: nextCode(),
        kind: 'fact',
        title: `Hecho confirmado (${ans.questionId})`,
        description: `${ans.answerValue}${ans.clarification ? ` — Aclaración: ${ans.clarification}` : ''}`,
        sourceRef: ans.questionId,
        severity: 'low',
        createdAt: now
      });
    }
  }

  // Regla de contradicción 1: Redondeo de fichadas vs preservar originales
  const q1 = byQ.get('Q-RND-01');
  const q2 = byQ.get('Q-RND-02');
  if (
    q1?.answerValue.includes('Alterar la hora de fichada') &&
    q2?.answerValue.includes('Sí, las marcaciones originales deben quedar intactas')
  ) {
    findings.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: nextCode(),
      kind: 'contradiction',
      title: 'Contradicción crítica: alterar fichada vs preservar registro original',
      description:
        'Se solicitó alterar la hora de fichada registrada, pero también se confirmó la obligación de mantener intactas las marcaciones originales para auditoría. No debe modificarse IT2011; debe usarse valoración/tolerancia en evaluación de tiempos.',
      sourceRef: 'Q-RND-01 / Q-RND-02',
      severity: 'critical',
      createdAt: now
    });
  }

  // Regla de contradicción 2: "Sin impacto en nómina" vs requerimiento que afecta conceptos/horas extra/retroactividad
  const qPay = byQ.get('Q-TRV-PAY');
  const reqLower = caseRecord.requirementRaw.toLowerCase();
  if (
    qPay?.answerValue.includes('No impacta nómina') &&
    /(hora extra|horas extra|bono|cc-n[oó]mina|retroactiv|n[oó]mina|salario|descuento)/.test(reqLower)
  ) {
    findings.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: nextCode(),
      kind: 'contradiction',
      title: 'Contradicción de impacto en nómina',
      description:
        'El requerimiento menciona conceptos salariales, horas extra o retroactividad, pero en entrevista se declaró ausencia de impacto en nómina. Requiere confirmación explícita antes de aprobar.',
      sourceRef: 'Q-TRV-PAY',
      severity: 'critical',
      createdAt: now
    });
  }

  // Regla de contradicción 3: Producto On-Premise ECC vs respuesta SF Time Tracking
  const q3 = byQ.get('Q-RND-03');
  if (
    q3?.answerValue.includes('SuccessFactors Time Tracking') &&
    caseRecord.context.product.toLowerCase().includes('ecc')
  ) {
    findings.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: nextCode(),
      kind: 'contradiction',
      title: 'Contradicción de arquitectura SAP (ECC vs SF Time Tracking)',
      description:
        'El contexto declara SAP ECC On-Premise pero la entrevista seleccionó SuccessFactors Time Tracking activo.',
      sourceRef: 'Q-RND-03 / Contexto',
      severity: 'critical',
      createdAt: now
    });
  }

  // Regla de supuesto: Desarrollo Z solicitado sin validar estándar
  const qZ2 = byQ.get('Q-ZRP-02');
  if (qZ2?.answerValue.includes('No se evaluaron transacciones estándar')) {
    findings.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: nextCode(),
      kind: 'assumption',
      title: 'Supuesto no validado: necesidad de desarrollo Z',
      description:
        'El solicitante pide desarrollo Z sin haber contrastado las transacciones estándar PT_QTA10, PT_BAL00 o Ad Hoc Query.',
      sourceRef: 'Q-ZRP-02',
      severity: 'high',
      createdAt: now
    });
  }

  // Regla de riesgo: No preservar fichadas originales
  if (q2?.answerValue.includes('No es requerido preservar')) {
    findings.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: nextCode(),
      kind: 'risk',
      title: 'Riesgo legal por sobrescritura de marcaciones',
      description:
        'Descartar la preservación de fichadas originales puede incumplir normativa laboral y auditorías sindicales/ministeriales. Requiere visto bueno legal.',
      sourceRef: 'Q-RND-02',
      severity: 'high',
      createdAt: now
    });
  }

  return findings;
}

export function extractExplicitUnknowns(
  context: SapContext,
  answers: InterviewAnswer[]
): string[] {
  const unknowns: string[] = [];
  if (!context.release.trim() || context.release.trim().toLowerCase() === 'no sé') {
    unknowns.push('Release SAP exacto / Support Package desconocido');
  }
  if (!context.country.trim() || context.country.trim().toLowerCase() === 'no sé') {
    unknowns.push('País / localización legal sin definir');
  }
  if (!context.knownConfig.trim() || context.knownConfig.trim().toLowerCase() === 'no sé') {
    unknowns.push('Configuración IMG / esquemas vigentes desconocidos');
  }
  if (!context.scope.trim() || context.scope.trim().toLowerCase() === 'no sé') {
    unknowns.push('Alcance de sociedades / convenios sin confirmar');
  }
  for (const ans of answers) {
    if (ans.answerType === 'unknown') {
      unknowns.push(`Pendiente en entrevista (${ans.questionId}): ${ans.questionText}`);
    }
  }
  return Array.from(new Set(unknowns));
}

export function matchKnowledgeCatalog(
  caseRecord: CaseRecord,
  catalog: KnowledgeCatalogItem[]
): KnowledgeCatalogItem[] {
  const text = `${caseRecord.requirementRaw} ${caseRecord.context.process} ${caseRecord.context.knownConfig}`.toLowerCase();
  const scored = catalog.map((item) => {
    let score = 0;
    if (item.module === caseRecord.context.module) score += 4;
    const keywords = item.topic.toLowerCase().split(/\s+/);
    for (const kw of keywords) {
      if (kw.length > 2 && text.includes(kw)) score += 2;
    }
    return { item, score };
  });

  const matched = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.item);

  return matched.length > 0 ? matched.slice(0, 4) : catalog.slice(0, 2);
}

export function generateAlternatives(
  caseRecord: CaseRecord,
  matchedKnowledge: KnowledgeCatalogItem[],
  answers: InterviewAnswer[]
): Alternative[] {
  const pattern = detectDomainPattern(caseRecord.requirementRaw, caseRecord.context);
  const evidenceCodes = matchedKnowledge.map((k) => k.code);
  const releaseUnknown =
    !caseRecord.context.release.trim() || caseRecord.context.release.trim().toLowerCase() === 'no sé';

  const qZ2 = answers.find((a) => a.questionId === 'Q-ZRP-02');
  const standardInsufficient = Boolean(qZ2?.answerValue.includes('no cubren campos'));

  const alts: Alternative[] = [];

  if (pattern === 'rounding') {
    alts.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'ALT-001',
      category: 'standard_config',
      title: 'Configuración estándar de reglas de redondeo y tolerancias (V_T559R / T555Z / TM00-TM04)',
      summary:
        'Mantener las marcaciones originales intactas en IT2011 (TEVEN) y configurar intervalos de redondeo/tolerancia en evaluación de tiempos PT60 para generar clases de tiempo valoradas.',
      pros: [
        'Preserva trazabilidad completa de fichadas originales para auditoría laboral.',
        'Evita desarrollo ABAP Z y facilita mantenimiento ante cambios de convenio.',
        'Alineado a Fit-to-Standard SAP.'
      ],
      cons: [
        'Requiere esquema de evaluación de tiempos activo (TM00/TM04) y pruebas de regresión en PT60.'
      ],
      risks: [
        releaseUnknown
          ? 'Riesgo de disponibilidad no verificada: el release y esquema activo del cliente aún son desconocidos.'
          : 'Posible impacto en saldos históricos si se ejecuta evaluación retroactiva sin fecha de corte.'
      ],
      impactLevel: 'medium',
      effortQualitative: releaseUnknown
        ? 'No estimable hasta confirmar release y esquema (sujeto a análisis técnico)'
        : 'Bajo–Medio (configuración IMG + pruebas PT60)',
      prerequisites: [
        'Confirmar release SAP y esquema de evaluación activo (TM00/TM04 o SF Time Tracking).',
        'Definir tabla de tolerancias aprobada por Relaciones Laborales.'
      ],
      assumptions: [
        'Se asume existencia de evaluación de tiempos activa; pendiente de verificación en mandante.'
      ],
      rationale:
        'Prioridad Fit-to-Standard: resuelve el problema X (tolerancias/horas extra) sin alterar el dato crudo ni introducir código custom.',
      isRecommended: !standardInsufficient,
      exceptionJustification: '',
      evidenceCodes
    });

    alts.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'ALT-002',
      category: 'process_redesign',
      title: 'Rediseño operativo: control de puntualidad/horas extra vía flujo de aprobación de jefatura',
      summary:
        'No redondear automáticamente las marcaciones; gestionar las desviaciones mediante workflow de autorización de horas extra (IT2002 / IT2010).',
      pros: ['Cero riesgo de alteración automática errónea.', 'Responsabilidad explícita de supervisión.'],
      cons: ['Mayor carga operativa para supervisores si el volumen diario es alto.'],
      risks: ['Demoras en cierre de prenómina si no hay disciplina de aprobación.'],
      impactLevel: 'low',
      effortQualitative: 'Bajo (procedimiento operativo + capacitación)',
      prerequisites: ['Definir política de autorización previa de horas extra.'],
      assumptions: ['Volumen de excepciones manejable por jefatura.'],
      rationale: 'Alternativa válida cuando la regla de negocio requiere criterio humano y no automatismo rígido.',
      isRecommended: false,
      exceptionJustification: '',
      evidenceCodes
    });

    alts.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'ALT-003',
      category: 'extension_z',
      title: 'Ampliación custom (PCR Z / BAdI en evaluación de tiempos)',
      summary:
        'Implementar regla de cálculo personal (PCR) o BAdI específica solo si las tablas V_T559R/T555Z no cubren lógica compleja de convenio.',
      pros: ['Flexibilidad total para casuística compleja.'],
      cons: ['Mayor costo de desarrollo, pruebas unitarias, transporte y mantenimiento futuro.'],
      risks: ['Deuda técnica en upgrades a S/4HANA H4S4 y riesgo de errores retroactivos en PT60.'],
      impactLevel: 'high',
      effortQualitative: 'Alto (desarrollo + testing integral; sin horas estimadas por falta de especificación técnica)',
      prerequisites: ['Justificación documentada de brecha estándar.', 'Aprobación de arquitectura SAP.'],
      assumptions: ['Se demuestra insuficiencia de V_T559R / T555Z.'],
      rationale: 'Último recurso tras agotar evaluación estándar Fit-to-Standard.',
      isRecommended: false,
      exceptionJustification: '',
      evidenceCodes
    });
  } else {
    alts.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'ALT-001',
      category: 'standard_config',
      title: 'Solución Fit-to-Standard mediante configuración IMG / transacciones estándar',
      summary:
        'Utilizar transacciones, tablas de parametrización y reportes estándar SAP identificados en el catálogo antes de construir desarrollos Z.',
      pros: [
        'Mínima deuda técnica y compatibilidad garantizada con actualizaciones.',
        'Menor riesgo en nómina y replicación EC–ECP.'
      ],
      cons: ['Layout o comportamiento sujeto a capacidades del estándar en el release vigente.'],
      risks: [
        releaseUnknown
          ? 'Disponibilidad exacta sujeta a verificación de release del mandante.'
          : 'Requiere validación de autorizaciones y roles de usuario.'
      ],
      impactLevel: 'medium',
      effortQualitative: releaseUnknown
        ? 'Pendiente de confirmación de release y alcance'
        : 'Bajo–Medio (parametrización estándar)',
      prerequisites: [
        'Validar datos maestros y vigencia en ambiente QAS.',
        'Confirmar que no existen restricciones locales no cubiertas.'
      ],
      assumptions: ['Cobertura estándar aplicable al release del cliente.'],
      rationale: 'Cumple principio obligatorio Fit-to-Standard como primera opción evaluada.',
      isRecommended: !standardInsufficient,
      exceptionJustification: '',
      evidenceCodes
    });

    alts.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'ALT-002',
      category: 'process_redesign',
      title: 'Ajuste de proceso operativo y gobernanza de datos maestros',
      summary:
        'Corregir el origen operativo del desvío (secuencia de carga, fechas de vigencia o conciliación previa al cierre) sin modificar el sistema.',
      pros: ['Sin cambios en código ni riesgo técnico en producción.'],
      cons: ['Depende de disciplina operativa de los equipos usuarios.'],
      risks: ['Recurrencia si no se documenta un procedimiento de control.'],
      impactLevel: 'low',
      effortQualitative: 'Bajo (procedimiento y capacitación)',
      prerequisites: ['Acuerdo de procedimiento con responsables de área.'],
      assumptions: ['El problema proviene de carga o secuencia operativa.'],
      rationale: 'Resuelve causas raíz operativas frecuentemente confundidas con fallos de sistema.',
      isRecommended: false,
      exceptionJustification: '',
      evidenceCodes
    });

    alts.push({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'ALT-003',
      category: 'extension_z',
      title: 'Ampliación / Desarrollo Z controlado',
      summary:
        'Construcción de reporte Z, BAdI o regla específica únicamente ante brecha demostrada del estándar.',
      pros: ['Ajuste exacto a requerimiento particular o layout legal específico.'],
      cons: ['Costo de construcción, mantenimiento y regresión en cada upgrade.'],
      risks: ['Impacto en performance, seguridad de accesos y retroactividad si toca cálculo.'],
      impactLevel: 'high',
      effortQualitative: 'Alto (requiere estimación formal tras diseño técnico)',
      prerequisites: ['Excepción Fit-to-Standard justificada y aprobada por revisor.'],
      assumptions: ['Brecha estándar verificada en QAS.'],
      rationale: 'Solo elegible con justificación explícita de por qué el estándar no es viable.',
      isRecommended: standardInsufficient,
      exceptionJustification: standardInsufficient
        ? 'Reportes/capacidades estándar evaluados y declarados insuficientes en entrevista.'
        : '',
      evidenceCodes
    });
  }

  return alts;
}

export function analyzeImpact(
  caseRecord: CaseRecord,
  answers: InterviewAnswer[]
): ImpactAnalysis {
  const pattern = detectDomainPattern(caseRecord.requirementRaw, caseRecord.context);
  const byQ = new Map(answers.map((a) => [a.questionId, a]));
  const isEcEcp =
    caseRecord.context.module === 'SF_EC' ||
    caseRecord.context.module === 'SF_ECP' ||
    byQ.get('Q-TRV-ECECP')?.answerValue.includes('BIB');

  const deps: string[] = [];
  const specialists: string[] = [];

  if (pattern === 'rounding' || pattern === 'duplicates' || pattern === 'vacations') {
    deps.push('Evaluación de Tiempos (PT60) -> Clases de tiempo / Contingentes IT2006 -> Cluster B2.');
    deps.push('Transferencia de tiempos valorados a Nómina (ZL / IT2010).');
    specialists.push('Consultor Senior SAP HCM PT / Time Tracking');
  }
  if (pattern === 'ceco') {
    deps.push('Employee Central (Job Info / Cost Distribution) -> Replicación BIB -> PA0001 / PA0027.');
    deps.push('Imputación contable en Nómina -> Contabilización FI/CO (RPCIPE00).');
    specialists.push('Consultor Integración EC–ECP', 'Especialista SAP Finance / Controlling (CO)');
  }
  if (pattern === 'wage_type' || pattern === 'retroactivity' || byQ.get('Q-TRV-PAY')?.answerValue.includes('Sí')) {
    deps.push('Catálogo de CC-nóminas (T512W) -> Esquema de Cálculo PY -> Contabilización FI y Libro de Sueldos.');
    specialists.push('Consultor Senior SAP Nómina (PY)');
  }

  const country = caseRecord.context.country || 'Sin especificar';
  if (/argentina|ar/i.test(country) || pattern === 'rounding' || pattern === 'retroactivity') {
    specialists.push('Revisor Legal / Relaciones Laborales (Convenios / LCT)');
  }
  if (specialists.length === 0) {
    specialists.push('Consultor Funcional SAP del módulo correspondiente');
  }

  const qPay = byQ.get('Q-TRV-PAY');
  const payrollImpact = qPay?.answerValue.includes('No impacta')
    ? 'Declarado sin impacto directo en nómina (sujeto a verificación en pruebas de integración).'
    : 'Impacto potencial en cálculo de nómina (PY), bases de acumulación y/o exportación contable; requiere corrida paralela en QAS.';

  const retroactivityImpact =
    pattern === 'retroactivity' || qPay?.answerValue.includes('retroactividad')
      ? 'Alto riesgo de retroactividad (IT0003 / PA03). Se debe definir fecha de vigencia y validar diferencias sobre períodos cerrados.'
      : 'Riesgo moderado: validar fecha límite de retroactividad en IT0003 antes de transportar cambios.';

  const ecEcpIntegration = isEcEcp
    ? 'Requiere validación de mapeo BIB/PTP, manejo de errores en SLG1 y consistencia de fechas efectivas entre EC y ECP.'
    : 'Sin evidencia de replicación EC–ECP activa en el alcance actual (o marcada como No Aplica).';

  const countryCompliance = `Localización declarada: ${country}. Validar cumplimiento laboral, fiscal y de preservación de registros según normativa vigente.`;

  return {
    functionalDependencies: deps.length > 0 ? deps : ['Dependencias funcionales estándar del módulo seleccionado.'],
    ecEcpIntegration,
    payrollImpact,
    retroactivityImpact,
    countryCompliance,
    specialistReviewsRequired: Array.from(new Set(specialists)),
    normativeDisclaimer:
      'Aviso normativo: esta herramienta no emite certeza legal ni fiscal. Toda regla con impacto laboral, impositivo o de auditoría requiere validación formal del área Legal/Payroll local con fuentes oficiales.'
  };
}

export function evaluateReadiness(
  caseRecord: CaseRecord,
  answers: InterviewAnswer[],
  findings: Finding[],
  alternatives: Alternative[]
): ReadinessReport {
  const criticalContradictions = findings.filter((f) => f.kind === 'contradiction' && f.severity === 'critical');
  const answeredSubstantive = answers.filter(
    (a) => a.answerType === 'option' || a.answerType === 'custom'
  );
  const releaseKnown =
    Boolean(caseRecord.context.release.trim()) &&
    caseRecord.context.release.trim().toLowerCase() !== 'no sé';
  const countryKnown =
    Boolean(caseRecord.context.country.trim()) &&
    caseRecord.context.country.trim().toLowerCase() !== 'no sé';
  const recommendedAlt = alternatives.find((a) => a.isRecommended);
  const zWithoutJustification =
    recommendedAlt?.category === 'extension_z' && !recommendedAlt.exceptionJustification.trim();

  const criteria: ReadinessCriterion[] = [
    {
      id: 'RD-01',
      label: 'Requerimiento claro y análisis XY separado',
      passed: !caseRecord.xyAnalysis.isVague && Boolean(caseRecord.xyAnalysis.xProblem.trim()),
      weight: 20,
      isCritical: true,
      detail: caseRecord.xyAnalysis.isVague
        ? 'Bloqueo: requerimiento demasiado vago o incompleto.'
        : 'Requerimiento capturado con separación X/Y.'
    },
    {
      id: 'RD-02',
      label: 'Contexto SAP mínimo completo (módulo, producto, release y país)',
      passed: releaseKnown && countryKnown && Boolean(caseRecord.context.product.trim()),
      weight: 20,
      isCritical: true,
      detail:
        releaseKnown && countryKnown
          ? 'Contexto base definido.'
          : 'Bloqueo: falta definir release SAP o país en el contexto.'
    },
    {
      id: 'RD-03',
      label: 'Entrevista adaptativa con respuestas sustantivas (mínimo 2)',
      passed: answeredSubstantive.length >= 2,
      weight: 20,
      isCritical: true,
      detail: `${answeredSubstantive.length} respuestas sustantivas registradas (sin contar "No sé").`
    },
    {
      id: 'RD-04',
      label: 'Cero contradicciones críticas abiertas',
      passed: criticalContradictions.length === 0,
      weight: 20,
      isCritical: true,
      detail:
        criticalContradictions.length === 0
          ? 'Sin contradicciones críticas.'
          : `Bloqueo: ${criticalContradictions.length} contradicción(es) crítica(s) sin resolver.`
    },
    {
      id: 'RD-05',
      label: 'Alternativa recomendada con cumplimiento Fit-to-Standard',
      passed: Boolean(recommendedAlt) && !zWithoutJustification,
      weight: 20,
      isCritical: true,
      detail: zWithoutJustification
        ? 'Bloqueo: se recomienda desarrollo Z sin justificación de excepción Fit-to-Standard.'
        : recommendedAlt
          ? `Alternativa recomendada: ${recommendedAlt.code}.`
          : 'Falta seleccionar una alternativa recomendada.'
    }
  ];

  const score = criteria.reduce((acc, c) => acc + (c.passed ? c.weight : 0), 0);
  const criticalBlockers = criteria
    .filter((c) => c.isCritical && !c.passed)
    .map((c) => `${c.id}: ${c.detail}`);
  const missingItems = criteria.filter((c) => !c.passed).map((c) => c.label);

  const canApprove = criticalBlockers.length === 0;
  const status = !canApprove ? 'blocked' : missingItems.length > 0 ? 'ready_with_warnings' : 'ready';

  return {
    ruleVersion: READINESS_RULE_VERSION,
    score,
    status,
    canApprove,
    criticalBlockers,
    missingItems,
    criteria
  };
}

export function computeMaterialHash(
  caseRecord: Pick<CaseRecord, 'requirementRaw' | 'businessGoal' | 'xyAnalysis' | 'context'>,
  answers: InterviewAnswer[],
  alternatives: Alternative[]
): string {
  const payload = {
    requirementRaw: caseRecord.requirementRaw.trim(),
    businessGoal: caseRecord.businessGoal.trim(),
    xProblem: caseRecord.xyAnalysis.xProblem.trim(),
    yProposedSolution: caseRecord.xyAnalysis.yProposedSolution.trim(),
    context: caseRecord.context,
    answers: answers
      .map((a) => ({
        questionId: a.questionId,
        answerType: a.answerType,
        answerValue: a.answerValue,
        clarification: a.clarification
      }))
      .sort((a, b) => a.questionId.localeCompare(b.questionId)),
    recommendedAlt: alternatives.find((a) => a.isRecommended)?.code || null
  };
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function generateUatAndSpec(
  caseRecord: CaseRecord,
  findings: Finding[],
  alternatives: Alternative[],
  impact: ImpactAnalysis,
  activeApproval: ReviewRecord
): { spec: FunctionalSpec; scenarios: UatScenario[] } {
  const selectedAlt = alternatives.find((a) => a.isRecommended) || alternatives[0];
  const now = new Date().toISOString();
  const mainFindingCode = findings[0]?.code || 'FND-001';
  const pattern = detectDomainPattern(caseRecord.requirementRaw, caseRecord.context);

  const scenarios: UatScenario[] = [
    {
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'UAT-001',
      traceReqId: caseRecord.code,
      traceAltId: selectedAlt.code,
      traceFindingId: mainFindingCode,
      title: 'Escenario positivo principal — Validación de flujo estándar configurado',
      scenarioType: 'positive',
      preconditions: `Ambiente QAS con configuración ${selectedAlt.code} aplicada en ${caseRecord.context.product} (${caseRecord.context.release}).`,
      steps: [
        'Ingresar datos maestros de prueba sintéticos (empleado ficticio sin datos reales).',
        'Ejecutar el proceso operativo/evaluación correspondiente en ambiente QAS.',
        'Verificar resultado esperado y consistencia con la regla aprobada.'
      ],
      expectedResult:
        pattern === 'rounding'
          ? 'La evaluación calcula la tolerancia/valoración esperada manteniendo intacta la fichada original en IT2011/Time Recording.'
          : 'El proceso ejecuta conforme a la alternativa aprobada sin requerir intervención manual.',
      generatedAt: now
    },
    {
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'UAT-002',
      traceReqId: caseRecord.code,
      traceAltId: selectedAlt.code,
      traceFindingId: mainFindingCode,
      title: 'Escenario negativo — Datos incompletos, fuera de rango o sin vigencia',
      scenarioType: 'negative',
      preconditions: 'Empleado sintético con fecha de vigencia vencida, dato maestro incompleto o marcación faltante.',
      steps: [
        'Intentar ejecutar la operación con datos de entrada inválidos o incompletos.',
        'Observar el mensaje de error o bloqueo de evaluación/replicación.'
      ],
      expectedResult:
        'El sistema rechaza o señala la inconsistencia en log sin corromper saldos ni generar liquidación errónea.',
      generatedAt: now
    },
    {
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: 'UAT-003',
      traceReqId: caseRecord.code,
      traceAltId: selectedAlt.code,
      traceFindingId: mainFindingCode,
      title: 'Escenario de excepción y retroactividad / nómina',
      scenarioType: 'exception',
      preconditions: 'Caso límite con cambio retroactivo o excepción convencional aplicable.',
      steps: [
        'Registrar novedad retroactiva en período cerrado o condición excepcional de convenio.',
        'Ejecutar evaluación de tiempos / simulación de nómina y revisar diferencias.'
      ],
      expectedResult:
        'El cálculo respeta la fecha límite de retroactividad y genera diferencias trazables para control del especialista.',
      generatedAt: now
    }
  ];

  const spec: FunctionalSpec = {
    caseCode: caseRecord.code,
    title: `Especificación Funcional — ${caseRecord.title}`,
    approvedAt: activeApproval.createdAt,
    approvedBy: activeApproval.reviewerName,
    businessNeed: caseRecord.xyAnalysis.xProblem,
    selectedAlternative: selectedAlt,
    scopeAndContext: caseRecord.context,
    impactSummary: impact,
    traceabilityMatrix: [
      {
        reqId: caseRecord.code,
        findingCodes: findings.slice(0, 5).map((f) => f.code),
        evidenceCodes: selectedAlt.evidenceCodes,
        altCode: selectedAlt.code,
        uatCodes: scenarios.map((s) => s.code)
      }
    ],
    functionalRules: [
      `Problema de negocio validado (X): ${caseRecord.xyAnalysis.xProblem}`,
      `Solución aprobada (${selectedAlt.code}): ${selectedAlt.title}`,
      ...selectedAlt.prerequisites.map((p) => `Prerequisito: ${p}`)
    ],
    exceptionsAndControls: [
      'Preservar trazabilidad de datos originales sin sobrescritura destructiva.',
      ...impact.specialistReviewsRequired.map((s) => `Revisión obligatoria requerida: ${s}`),
      impact.normativeDisclaimer
    ]
  };

  return { spec, scenarios };
}

export function getModuleLabel(mod: SapModule): string {
  const labels: Record<SapModule, string> = {
    SAP_HCM_PT: 'SAP HCM Tiempos (PT)',
    SAP_HCM_PY: 'SAP HCM Nómina (PY)',
    SF_EC: 'SuccessFactors Employee Central (EC)',
    SF_ECP: 'SuccessFactors EC Payroll (ECP)',
    SF_TIME_OFF: 'SuccessFactors Time Off',
    SF_TIME_TRACKING: 'SuccessFactors Time Tracking',
    SAP_OTHER: 'Otro módulo SAP (extensible)'
  };
  return labels[mod];
}
