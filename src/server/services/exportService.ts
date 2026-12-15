import type { CaseDetailResponse } from '../../shared/types.js';

export function exportDiagnosisMarkdown(detail: CaseDetailResponse): string {
  const { caseRecord, findings, alternatives, impact, readiness, matchedKnowledge, specUnlocked, functionalSpec, uatScenarios } =
    detail;
  const recommended = alternatives.find((a) => a.isRecommended);
  const approvalBadge = specUnlocked ? 'APROBADO VIGENTE' : 'BORRADOR NO APROBADO';

  const lines: string[] = [
    `# Diagnóstico SAP Discovery — ${caseRecord.code}: ${caseRecord.title}`,
    `**Estado del documento**: ${approvalBadge}`,
    `**Modo**: ${caseRecord.isDemo ? 'DEMO (Datos sintéticos)' : 'Trabajo Local'}`,
    `**Readiness**: ${readiness.score}% (${readiness.status}) — Regla v${readiness.ruleVersion}`,
    '',
    '## 1. Necesidad Original y Análisis XY',
    `- **Requerimiento**: ${caseRecord.requirementRaw}`,
    `- **Objetivo de negocio**: ${caseRecord.businessGoal || 'No especificado'}`,
    `- **Problema real (X)**: ${caseRecord.xyAnalysis.xProblem}`,
    `- **Solución propuesta (Y)**: ${caseRecord.xyAnalysis.yProposedSolution}`,
    '',
    '## 2. Contexto SAP',
    `- **Módulo**: ${caseRecord.context.module}`,
    `- **Producto / Release**: ${caseRecord.context.product} / ${caseRecord.context.release || 'Desconocido'}`,
    `- **País**: ${caseRecord.context.country || 'Desconocido'}`,
    `- **Desconocidos explícitos**: ${caseRecord.context.unknowns.length ? caseRecord.context.unknowns.join('; ') : 'Ninguno'}`,
    '',
    '## 3. Hallazgos, Contradicciones y Supuestos',
    ...findings.map((f) => `- **[${f.code}] (${f.kind.toUpperCase()} / ${f.severity})** ${f.title}: ${f.description}`),
    '',
    '## 4. Fuentes Fit-to-Standard Consultadas',
    ...matchedKnowledge.map(
      (k) => `- **[${k.code}]** (${k.verificationStatus.toUpperCase()}) ${k.title} — ${k.sourceTitle} (${k.sourceUrl})`
    ),
    '',
    '## 5. Alternativas Evaluadas',
    ...alternatives.map(
      (a) =>
        `- **[${a.code}] ${a.isRecommended ? '⭐ RECOMENDADA — ' : ''}${a.title}** (${a.category}): ${a.summary} | Esfuerzo: ${a.effortQualitative}`
    ),
    '',
    '## 6. Impacto (Nómina, EC–ECP, Retroactividad y Cumplimiento)',
    `- **Nómina**: ${impact.payrollImpact}`,
    `- **Retroactividad**: ${impact.retroactivityImpact}`,
    `- **EC–ECP**: ${impact.ecEcpIntegration}`,
    `- **Revisiones especializadas requeridas**: ${impact.specialistReviewsRequired.join(', ')}`,
    `- _${impact.normativeDisclaimer}_`,
    '',
    '## 7. Bloqueos y Siguiente Paso',
    ...(readiness.criticalBlockers.length
      ? readiness.criticalBlockers.map((b) => `- BLOQUEO: ${b}`)
      : [`- Siguiente paso: ${recommended ? `Avanzar con ${recommended.code}` : 'Seleccionar alternativa y enviar a revisión.'}`])
  ];

  if (specUnlocked && functionalSpec) {
    lines.push(
      '',
      '---',
      `# Especificación Funcional Aprobada (${functionalSpec.caseCode})`,
      `Aprobado por: ${functionalSpec.approvedBy} (${functionalSpec.approvedAt})`,
      ...functionalSpec.functionalRules.map((r) => `- ${r}`),
      '',
      '## Escenarios UAT Trazables',
      ...uatScenarios.map(
        (u) => `- **[${u.code}] (${u.scenarioType})** [Req: ${u.traceReqId} | Alt: ${u.traceAltId} | Fnd: ${u.traceFindingId}] ${u.title} -> Esperado: ${u.expectedResult}`
      )
    );
  }

  return lines.join('\n');
}

export function exportUatCsv(detail: CaseDetailResponse): string {
  if (!detail.specUnlocked) {
    throw new Error('La exportación CSV de UAT está bloqueada hasta que exista aprobación humana vigente.');
  }
  const escapeCsv = (val: string) => `"${val.replaceAll('"', '""')}"`;
  const header = [
    'UAT_ID',
    'REQ_ID',
    'ALT_ID',
    'FINDING_ID',
    'Tipo',
    'Titulo',
    'Precondiciones',
    'Pasos',
    'Resultado_Esperado'
  ].join(',');

  const rows = detail.uatScenarios.map((u) =>
    [
      escapeCsv(u.code),
      escapeCsv(u.traceReqId),
      escapeCsv(u.traceAltId),
      escapeCsv(u.traceFindingId),
      escapeCsv(u.scenarioType),
      escapeCsv(u.title),
      escapeCsv(u.preconditions),
      escapeCsv(u.steps.join(' | ')),
      escapeCsv(u.expectedResult)
    ].join(',')
  );

  const csvContent = [header, ...rows].join('\n');
  return `\uFEFF${csvContent}`;
}

export function renderFunctionalDocumentFromTemplate(
  detail: CaseDetailResponse,
  templateContent: string,
  exclusions = 'No incluye desarrollos fuera del módulo confirmado ni modificaciones a períodos de nómina cerrados sin autorización expresa de Payroll y Auditoría.'
): string {
  if (!detail.specUnlocked || !detail.functionalSpec) {
    throw new Error('El documento funcional está bloqueado hasta que exista aprobación humana vigente.');
  }
  const spec = detail.functionalSpec;
  const wricefClass =
    spec.selectedAlternative.category === 'standard_config'
      ? 'C — Configuración Estándar SAP (Fit-to-Standard)'
      : spec.selectedAlternative.category === 'extension_z'
        ? 'E / R — Extensibilidad / Desarrollo Z (WRICEF)'
        : 'B — Rediseño de Proceso';

  const rulesText = spec.functionalRules.map((r, i) => `| RN-${String(i + 1).padStart(2, '0')} | ${r} |`).join('\n');
  const controlsText = spec.exceptionsAndControls.map((c) => `- ${c}`).join('\n');
  const alternativesTable = detail.alternatives
    .map(
      (a) =>
        `| ${a.code} | ${a.category} | ${a.title} | ${a.impactLevel.toUpperCase()} | ${a.effortQualitative} | ${a.code === spec.selectedAlternative.code ? '**SELECCIONADA**' : 'Descartada'} |`
    )
    .join('\n');
  const knowledgeRefs = detail.matchedKnowledge.length
    ? detail.matchedKnowledge
        .map(
          (k) =>
            `- **[${k.code}] (${k.verificationStatus.toUpperCase()})** ${k.title} — ${k.standardCapability} _(Objetos: ${k.imgObjects.join(', ') || 'Por validar'} | Fuente: ${k.sourceTitle})_`
        )
        .join('\n')
    : '- Sin referencias de catálogo vinculadas; validar objetos IMG en ambiente DEV.';
  const assumptionsText = detail.findings
    .filter((f) => f.kind === 'assumption')
    .map((f) => `- **[${f.code}]** ${f.title}: ${f.description}`)
    .join('\n') || '- Sin supuestos adicionales registrados.';
  const dependenciesText =
    [
      ...detail.impact.functionalDependencies.map((d) => `- Dependencia: ${d}`),
      ...detail.caseRecord.context.unknowns.map((u) => `- Incógnita a confirmar: ${u}`)
    ].join('\n') || '- Sin dependencias bloqueantes pendientes.';
  const rtmTable = spec.traceabilityMatrix
    .map(
      (r) =>
        `| ${r.reqId} | ${r.findingCodes.join(', ') || '—'} | ${r.evidenceCodes.join(', ') || '—'} | ${r.altCode} | ${r.uatCodes.join(', ') || '—'} |`
    )
    .join('\n');

  const uatText = detail.uatScenarios
    .map(
      (u) =>
        `### ${u.code} (${u.scenarioType.toUpperCase()}) — ${u.title}\n` +
        `- **Trazabilidad**: ${u.traceReqId} | ${u.traceAltId} | ${u.traceFindingId}\n` +
        `- **Precondiciones**: ${u.preconditions}\n` +
        `- **Pasos**:\n${u.steps.map((s, idx) => `  ${idx + 1}. ${s}`).join('\n')}\n` +
        `- **Resultado esperado**: ${u.expectedResult}`
    )
    .join('\n\n');

  const impactSummary =
    `- **Nómina (PY)**: ${detail.impact.payrollImpact}\n` +
    `- **Retroactividad**: ${detail.impact.retroactivityImpact}\n` +
    `- **Integración EC–ECP**: ${detail.impact.ecEcpIntegration}\n` +
    `- **Cumplimiento local**: ${detail.impact.countryCompliance}\n` +
    `- **Revisiones especializadas**: ${detail.impact.specialistReviewsRequired.join(', ')}`;

  const replacements: Record<string, string> = {
    '{{CASE_CODE}}': detail.caseRecord.code,
    '{{SPEC_CODE}}': `FS-${detail.caseRecord.code}`,
    '{{TITLE}}': detail.caseRecord.title,
    '{{REQUIREMENT}}': detail.caseRecord.requirementRaw,
    '{{OBJECTIVE}}': detail.caseRecord.businessGoal || 'No especificado',
    '{{BUSINESS_NEED}}': spec.businessNeed,
    '{{PRODUCT}}': detail.caseRecord.context.product,
    '{{RELEASE}}': detail.caseRecord.context.release || 'Por confirmar',
    '{{COUNTRY}}': detail.caseRecord.context.country || 'No especificado',
    '{{MODULE}}': detail.caseRecord.context.module,
    '{{WRICEF_CLASS}}': wricefClass,
    '{{SCOPE}}': detail.caseRecord.context.scope || 'Definido en contexto',
    '{{EXCLUSIONS}}': exclusions,
    '{{SOLUTION_CODE}}': spec.selectedAlternative.code,
    '{{SOLUTION_TITLE}}': spec.selectedAlternative.title,
    '{{SOLUTION_SUMMARY}}': spec.selectedAlternative.summary,
    '{{ALTERNATIVES_TABLE}}': alternativesTable,
    '{{KNOWLEDGE_REFS}}': knowledgeRefs,
    '{{FUNCTIONAL_RULES}}': rulesText,
    '{{CONTROLS}}': controlsText,
    '{{IMPACT_SUMMARY}}': impactSummary,
    '{{ASSUMPTIONS}}': assumptionsText,
    '{{DEPENDENCIES}}': dependenciesText,
    '{{RTM_TABLE}}': rtmTable,
    '{{UAT_CASES}}': uatText,
    '{{APPROVED_BY}}': spec.approvedBy,
    '{{APPROVED_AT}}': spec.approvedAt
  };

  let output = templateContent;
  for (const [token, val] of Object.entries(replacements)) {
    output = output.replaceAll(token, val);
  }
  return output;
}

export const DEFAULT_FUNCTIONAL_SPEC_TEMPLATE = `# Especificación Funcional SAP (WRICEF) — {{SPEC_CODE}}
**Título**: {{TITLE}}
**Módulo / Producto**: {{MODULE}} · {{PRODUCT}} ({{RELEASE}}) · **País**: {{COUNTRY}}
**Clasificación WRICEF**: {{WRICEF_CLASS}}
**Estado**: APROBADO VIGENTE · **Aprobado por**: {{APPROVED_BY}} · **Fecha**: {{APPROVED_AT}}

---

## 1. Resumen Ejecutivo y Contexto de Negocio
- **Requerimiento solicitado (Y)**: {{REQUIREMENT}}
- **Objetivo de negocio**: {{OBJECTIVE}}
- **Necesidad real validada (X)**: {{BUSINESS_NEED}}
- **Alcance (In-Scope)**: {{SCOPE}}
- **Exclusiones (Out-of-Scope)**: {{EXCLUSIONS}}

## 2. Arquitectura Funcional y Decisión Fit-to-Standard
### 2.1 Solución Aprobada ({{SOLUTION_CODE}}) — {{SOLUTION_TITLE}}
{{SOLUTION_SUMMARY}}

### 2.2 Comparativa de Alternativas Evaluadas
| Código | Categoría | Alternativa | Impacto | Esfuerzo | Estado |
| --- | --- | --- | --- | --- | --- |
{{ALTERNATIVES_TABLE}}

### 2.3 Objetos SAP y Fuentes de Conocimiento
{{KNOWLEDGE_REFS}}

## 3. Diseño Funcional Detallado y Reglas de Negocio
### 3.1 Reglas de Negocio
| ID | Regla Funcional |
| --- | --- |
{{FUNCTIONAL_RULES}}

### 3.2 Controles, Excepciones y Manejo de Errores
{{CONTROLS}}

### 3.3 Análisis de Impacto (Nómina, Retroactividad e Integración)
{{IMPACT_SUMMARY}}

## 4. Seguridad, Autorizaciones y Cumplimiento
- Validar roles y objetos de autorización SAP (P_ORGIN / P_PERNR / SuccessFactors RBP) previo al pase a QA.
- Mantener trazabilidad y log de auditoría sobre cambios de parametrización y datos maestros.

## 5. Supuestos y Dependencias
### 5.1 Supuestos
{{ASSUMPTIONS}}

### 5.2 Dependencias e Incógnitas
{{DEPENDENCIES}}

## 6. Matriz de Trazabilidad (RTM)
| REQ ID | Hallazgos | Evidencias | Alternativa | Escenarios UAT |
| --- | --- | --- | --- | --- |
{{RTM_TABLE}}

## 7. Casos de Uso y Escenarios de Prueba UAT
{{UAT_CASES}}
`;
