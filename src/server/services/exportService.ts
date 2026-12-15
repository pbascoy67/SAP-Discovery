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
