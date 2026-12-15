import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from 'docx';
import type { CaseDetailResponse } from '../../shared/types.js';

const NAVY = '0B1F3A';
const BLUE_ACCENT = '1D4ED8';
const SLATE_DARK = '1E293B';
const SLATE_MUTED = '475569';
const BG_LIGHT = 'F1F5F9';
const BG_SOFT_BLUE = 'EFF6FF';
const BORDER_COLOR = 'CBD5E1';

const CELL_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
};

function getWricefLabel(category?: string): string {
  if (category === 'standard_config') return 'C — Configuración Estándar SAP (Fit-to-Standard)';
  if (category === 'extension_z') return 'E / R — Extensibilidad / Desarrollo Z (WRICEF)';
  return 'B — Rediseño de Proceso / Operación Estándar';
}

function getScenarioLabel(type: string): string {
  if (type === 'positive') return 'Positivo';
  if (type === 'negative') return 'Negativo';
  return 'Excepción / Límite';
}

function sectionTitle(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 140 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 12, color: BLUE_ACCENT }
    },
    keepNext: true,
    children: [
      new TextRun({
        text,
        bold: true,
        size: 28,
        color: NAVY,
        font: 'Calibri'
      })
    ]
  });
}

function subSectionTitle(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 220, after: 100 },
    keepNext: true,
    children: [
      new TextRun({
        text,
        bold: true,
        size: 23,
        color: BLUE_ACCENT,
        font: 'Calibri'
      })
    ]
  });
}

function bodyParagraph(text: string, boldPrefix?: string): Paragraph {
  const children: TextRun[] = [];
  if (boldPrefix) {
    children.push(
      new TextRun({
        text: boldPrefix,
        bold: true,
        size: 21,
        color: SLATE_DARK,
        font: 'Calibri'
      })
    );
  }
  children.push(
    new TextRun({
      text,
      size: 21,
      color: SLATE_DARK,
      font: 'Calibri'
    })
  );
  return new Paragraph({
    spacing: { after: 100, line: 276 },
    children
  });
}

function bulletItem(text: string, boldPrefix?: string): Paragraph {
  const children: TextRun[] = [];
  if (boldPrefix) {
    children.push(
      new TextRun({
        text: boldPrefix,
        bold: true,
        size: 20,
        color: SLATE_DARK,
        font: 'Calibri'
      })
    );
  }
  children.push(
    new TextRun({
      text,
      size: 20,
      color: SLATE_DARK,
      font: 'Calibri'
    })
  );
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 60, line: 264 },
    children
  });
}

function makeCell(
  text: string,
  options?: { bold?: boolean; shaded?: boolean; fill?: string; color?: string; widthPct?: number }
): TableCell {
  return new TableCell({
    width: options?.widthPct ? { size: options.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading:
      options?.shaded || options?.fill
        ? { type: ShadingType.CLEAR, fill: options.fill ?? BG_LIGHT }
        : undefined,
    borders: CELL_BORDERS,
    margins: { top: 90, bottom: 90, left: 120, right: 120 },
    children: [
      new Paragraph({
        spacing: { after: 0, line: 240 },
        children: [
          new TextRun({
            text: text || '—',
            bold: options?.bold ?? false,
            size: 19,
            color: options?.color ?? SLATE_DARK,
            font: 'Calibri'
          })
        ]
      })
    ]
  });
}

function makeTable(headers: string[], rows: string[][], widthsPct?: number[]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h, i) =>
      makeCell(h, {
        bold: true,
        fill: NAVY,
        color: 'FFFFFF',
        widthPct: widthsPct?.[i]
      })
    )
  });

  const dataRows = rows.map(
    (row, rIdx) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cell, cIdx) =>
          makeCell(cell, {
            shaded: rIdx % 2 === 1,
            widthPct: widthsPct?.[cIdx]
          })
        )
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows]
  });
}

export async function generateFunctionalSpecDocx(
  detail: CaseDetailResponse,
  exclusions = 'No incluye desarrollos fuera del módulo confirmado ni modificaciones a períodos de nómina cerrados sin autorización expresa de Payroll y Auditoría.'
): Promise<Buffer> {
  if (!detail.specUnlocked || !detail.functionalSpec) {
    throw new Error('La exportación Word (.docx) está bloqueada hasta que exista aprobación humana vigente.');
  }

  const { caseRecord, functionalSpec, alternatives, findings, matchedKnowledge, impact, readiness, answers, uatScenarios } =
    detail;
  const spec = functionalSpec;
  const specCode = `FS-${caseRecord.code}`;
  const approvedDate = spec.approvedAt ? spec.approvedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const wricefClass = getWricefLabel(spec.selectedAlternative.category);

  const sapObjects = Array.from(new Set(matchedKnowledge.flatMap((k) => k.imgObjects)));
  const verifiedKnowledge = matchedKnowledge.filter((k) => k.verificationStatus === 'verified');
  const nonVerifiedKnowledge = matchedKnowledge.filter((k) => k.verificationStatus !== 'verified');
  const assumptions = findings.filter((f) => f.kind === 'assumption');
  const risks = findings.filter((f) => f.kind === 'risk' || f.severity === 'high' || f.severity === 'critical');

  const doc = new Document({
    creator: 'FDE SAP Discovery Intelligence 2.0',
    title: `${specCode} — ${caseRecord.title}`,
    description: 'Especificación Funcional SAP y Casos de Uso UAT',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 }
          }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${specCode} · Especificación Funcional SAP · ${caseRecord.context.product}`,
                    size: 16,
                    color: SLATE_MUTED,
                    font: 'Calibri'
                  })
                ]
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `FDE SAP Discovery Intelligence · Documento Aprobado (${spec.approvedBy}) · Página `,
                    size: 16,
                    color: SLATE_MUTED,
                    font: 'Calibri'
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: SLATE_MUTED,
                    font: 'Calibri'
                  })
                ]
              })
            ]
          })
        },
        children: [
          // Banner Portada Corporativa
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { type: ShadingType.CLEAR, fill: NAVY },
                    borders: CELL_BORDERS,
                    margins: { top: 240, bottom: 240, left: 220, right: 220 },
                    children: [
                      new Paragraph({
                        spacing: { after: 80 },
                        children: [
                          new TextRun({
                            text: 'ESPECIFICACIÓN FUNCIONAL SAP (WRICEF / FIT-TO-STANDARD)',
                            bold: true,
                            size: 18,
                            color: '93C5FD',
                            font: 'Calibri'
                          })
                        ]
                      }),
                      new Paragraph({
                        spacing: { after: 80 },
                        children: [
                          new TextRun({
                            text: `${specCode}: ${caseRecord.title}`,
                            bold: true,
                            size: 34,
                            color: 'FFFFFF',
                            font: 'Calibri'
                          })
                        ]
                      }),
                      new Paragraph({
                        spacing: { after: 0 },
                        children: [
                          new TextRun({
                            text: `${caseRecord.context.product} (${caseRecord.context.release || 'Release por confirmar'}) · País / Localización: ${caseRecord.context.country || 'AR'} · Readiness: ${readiness.score}%`,
                            size: 20,
                            color: 'E2E8F0',
                            font: 'Calibri'
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          new Paragraph({ spacing: { after: 180 } }),

          // Ficha de Control del Documento
          subSectionTitle('Control del Documento y Metadatos SAP'),
          makeTable(
            ['Atributo', 'Valor'],
            [
              ['ID Especificación / Caso', `${specCode} (${caseRecord.code})`],
              ['Módulo SAP Principal', caseRecord.context.module],
              ['Producto y Release', `${caseRecord.context.product} / ${caseRecord.context.release || 'Por confirmar'}`],
              ['País / Localización', caseRecord.context.country || 'No especificado'],
              ['Clasificación WRICEF', wricefClass],
              ['Estado de Aprobación', `APROBADO VIGENTE (Readiness ${readiness.score}%)`],
              ['Aprobado por / Fecha', `${spec.approvedBy} · ${approvedDate}`],
              ['Versión del Documento', '1.0 — Línea Base Aprobada']
            ],
            [32, 68]
          ),

          // 1. Resumen Ejecutivo y Contexto de Negocio
          sectionTitle('1. Resumen Ejecutivo y Contexto de Negocio'),
          subSectionTitle('1.1 Requerimiento Solicitado (Y) vs. Necesidad Real Validada (X)'),
          bodyParagraph(caseRecord.requirementRaw, 'Requerimiento original (Y): '),
          bodyParagraph(spec.businessNeed, 'Necesidad funcional validada (X): '),
          bodyParagraph(caseRecord.businessGoal || 'Optimizar el proceso de negocio garantizando cumplimiento y trazabilidad.', 'Objetivo de negocio: '),

          subSectionTitle('1.2 Alcance (In-Scope) y Exclusiones (Out-of-Scope)'),
          bodyParagraph(caseRecord.context.scope || 'Definido según estructura organizativa del requerimiento.', 'Alcance organizativo (In-Scope): '),
          bodyParagraph(exclusions, 'Exclusiones explícitas (Out-of-Scope): '),
          bodyParagraph(caseRecord.context.stakeholders || 'RRHH / Administración de Personal / Nómina / TI SAP', 'Stakeholders involucrados: '),
          bodyParagraph(caseRecord.context.constraints || 'Sujeto a normativa laboral vigente y calendario de liquidación.', 'Restricciones conocidas: '),

          // 2. Arquitectura Funcional y Decisión Fit-to-Standard
          sectionTitle('2. Arquitectura Funcional y Decisión Fit-to-Standard'),
          subSectionTitle(`2.1 Solución Aprobada — ${spec.selectedAlternative.code}: ${spec.selectedAlternative.title}`),
          bodyParagraph(spec.selectedAlternative.summary, 'Descripción de la solución: '),
          bodyParagraph(spec.selectedAlternative.rationale, 'Justificación Fit-to-Standard: '),
          bodyParagraph(
            `Impacto ${spec.selectedAlternative.impactLevel.toUpperCase()} · Esfuerzo estimado: ${spec.selectedAlternative.effortQualitative}`,
            'Evaluación de esfuerzo e impacto: '
          ),

          subSectionTitle('2.2 Comparativa de Alternativas Evaluadas'),
          makeTable(
            ['Código', 'Categoría', 'Alternativa', 'Impacto', 'Esfuerzo', 'Estado'],
            alternatives.map((a) => [
              a.code,
              a.category === 'standard_config' ? 'Estándar SAP' : a.category === 'extension_z' ? 'Extensión / Z' : 'Proceso',
              a.title,
              a.impactLevel.toUpperCase(),
              a.effortQualitative,
              a.code === spec.selectedAlternative.code ? 'SELECCIONADA' : 'Descartada'
            ]),
            [11, 16, 35, 11, 13, 14]
          ),

          subSectionTitle('2.3 Objetos SAP y Fuentes de Conocimiento Consultadas'),
          bodyParagraph(
            sapObjects.length ? sapObjects.join(', ') : 'A validar en sistema de desarrollo (IMG / SPRO / Tablas estándar).',
            'Transacciones, Vistas IMG, Tablas o Esquemas referenciados: '
          ),
          ...(verifiedKnowledge.length
            ? verifiedKnowledge.map((k) =>
                bulletItem(`${k.title} — ${k.standardCapability} (Fuente: ${k.sourceTitle})`, `[${k.code} · VERIFICADO] `)
              )
            : [bodyParagraph('No se registraron referencias verificadas en catálogo; validar objetos en ambiente DEV.')]),
          ...(nonVerifiedKnowledge.length
            ? nonVerifiedKnowledge.map((k) =>
                bulletItem(`${k.title} — ${k.standardCapability} (Requiere validación técnica en cliente)`, `[${k.code} · HIPÓTESIS] `)
              )
            : []),

          // 3. Diseño Funcional Detallado y Reglas de Negocio
          sectionTitle('3. Diseño Funcional Detallado y Reglas de Negocio'),
          subSectionTitle('3.1 Proceso Funcional Objetivo (To-Be)'),
          bodyParagraph(caseRecord.context.process || caseRecord.title, 'Proceso de negocio: '),
          bodyParagraph(
            caseRecord.context.knownConfig || 'Configuración base estándar del módulo sin parametrización previa confirmada.',
            'Situación / Configuración base conocida: '
          ),

          subSectionTitle('3.2 Reglas de Negocio y Lógica Funcional'),
          makeTable(
            ['ID Regla', 'Descripción de la Regla Funcional / Cálculo / Validación'],
            spec.functionalRules.map((r, idx) => [`RN-${String(idx + 1).padStart(2, '0')}`, r]),
            [15, 85]
          ),

          subSectionTitle('3.3 Controles, Excepciones y Manejo de Errores'),
          ...spec.exceptionsAndControls.map((c) => bulletItem(c)),

          subSectionTitle('3.4 Análisis de Impacto en Nómina, Integración y Retroactividad'),
          makeTable(
            ['Dimensión de Impacto', 'Análisis Detallado'],
            [
              ['Impacto en Nómina (PY)', impact.payrollImpact],
              ['Impacto en Retroactividad', impact.retroactivityImpact],
              ['Integración EC – ECP / Interfaces', impact.ecEcpIntegration],
              ['Cumplimiento Legal / País', impact.countryCompliance],
              ['Revisiones Especializadas', impact.specialistReviewsRequired.join(', ') || 'No requeridas']
            ],
            [30, 70]
          ),
          new Paragraph({
            spacing: { before: 80, after: 120 },
            shading: { type: ShadingType.CLEAR, fill: BG_SOFT_BLUE },
            children: [
              new TextRun({
                text: `Nota normativa: ${impact.normativeDisclaimer}`,
                italics: true,
                size: 18,
                color: SLATE_MUTED,
                font: 'Calibri'
              })
            ]
          }),

          // 4. Seguridad, Autorizaciones y Cumplimiento
          sectionTitle('4. Seguridad, Autorizaciones y Controles de Auditoría'),
          bulletItem('Validar roles y perfiles de autorización SAP (objeto P_ORGIN / P_PERNR / permisos de rol SuccessFactors RBP) antes de promover a QA.'),
          bulletItem('Garantizar registro de auditoría (Infotipos / Change Documents / Audit Trail) sobre modificaciones de datos maestros y parámetros de cálculo.'),
          bulletItem('Restringir la ejecución de procesos masivos o ajustes retroactivos a usuarios con rol de Administrador de Nómina / Tiempos autorizado.'),

          // 5. Supuestos, Dependencias, Riesgos y Entrevista Discovery
          sectionTitle('5. Supuestos, Dependencias, Riesgos y Entrevista'),
          subSectionTitle('5.1 Supuestos y Prerrequisitos'),
          ...(spec.selectedAlternative.prerequisites.length
            ? spec.selectedAlternative.prerequisites.map((p) => bulletItem(p, 'Prerrequisito: '))
            : []),
          ...(assumptions.length
            ? assumptions.map((a) => bulletItem(`${a.title}: ${a.description}`, `[${a.code}] `))
            : [bodyParagraph('Sin supuestos adicionales registrados fuera del alcance estándar.')]),

          subSectionTitle('5.2 Dependencias e Incógnitas Explícitas'),
          ...(impact.functionalDependencies.length
            ? impact.functionalDependencies.map((d) => bulletItem(d, 'Dependencia: '))
            : []),
          ...(caseRecord.context.unknowns.length
            ? caseRecord.context.unknowns.map((u) => bulletItem(u, 'A confirmar antes de pase a PRD: '))
            : [bodyParagraph('No quedan incógnitas críticas bloqueantes pendientes.')]),

          subSectionTitle('5.3 Riesgos Identificados'),
          ...(risks.length
            ? risks.map((r) => bulletItem(`${r.title} (${r.severity.toUpperCase()}): ${r.description}`, `[${r.code}] `))
            : [bodyParagraph('No se registran riesgos críticos abiertos.')]),

          subSectionTitle('5.4 Decisiones Clave Confirmadas en Entrevista Discovery'),
          ...(answers.length
            ? [
                makeTable(
                  ['Capa', 'Pregunta de Discovery', 'Respuesta Confirmada'],
                  answers.map((ans) => [ans.layer, ans.questionText, ans.clarification || ans.answerValue]),
                  [18, 42, 40]
                )
              ]
            : [bodyParagraph('No se registraron respuestas de entrevista.')]),

          // 6. Matriz de Trazabilidad (RTM)
          sectionTitle('6. Matriz de Trazabilidad (RTM)'),
          makeTable(
            ['REQ ID', 'Hallazgos Asociados', 'Evidencias / Fuentes', 'Alternativa', 'Escenarios UAT'],
            spec.traceabilityMatrix.map((row) => [
              row.reqId,
              row.findingCodes.join(', ') || '—',
              row.evidenceCodes.join(', ') || '—',
              row.altCode,
              row.uatCodes.join(', ') || '—'
            ]),
            [14, 24, 22, 14, 26]
          ),

          // 7. Casos de Uso y Escenarios de Prueba UAT
          sectionTitle('7. Casos de Uso y Escenarios de Prueba UAT'),
          bodyParagraph(
            `Se definen ${uatScenarios.length} escenarios UAT trazables al requerimiento ${caseRecord.code} y la solución ${spec.selectedAlternative.code}, cubriendo flujos positivos, negativos y casos límite.`
          ),
          makeTable(
            ['ID UAT', 'Tipo', 'Caso de Uso / Escenario', 'Precondiciones', 'Pasos de Ejecución', 'Resultado Esperado'],
            uatScenarios.map((u) => [
              `${u.code}\n(${u.traceReqId})`,
              getScenarioLabel(u.scenarioType),
              u.title,
              u.preconditions,
              u.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n'),
              u.expectedResult
            ]),
            [11, 10, 21, 18, 22, 18]
          ),

          // 8. Plan de Puesta en Producción (Cutover) y Aprobación
          sectionTitle('8. Plan de Puesta en Producción (Cutover) y Firmas (Sign-Off)'),
          bulletItem('Transporte controlado de órdenes (Customizing / Workbench) siguiendo secuencia DEV → QA → PRD con verificación de dependencias.'),
          bulletItem('Ejecución obligatoria de prueba paralela de nómina / tiempos en QA previo a la firma de aceptación de usuario (UAT Sign-Off).'),
          bulletItem('Comunicación operativa y manual breve para usuarios clave de RRHH / Administración de Personal.'),

          new Paragraph({ spacing: { after: 140 } }),
          makeTable(
            ['Rol', 'Responsable', 'Estado', 'Fecha'],
            [
              ['Consultor Funcional SAP', 'Equipo Discovery FDE', 'Emitido', approvedDate],
              ['Revisor / Arquitecto SAP', spec.approvedBy, 'Aprobado Vigente', approvedDate],
              ['Product Owner / Negocio', 'A confirmar en UAT', 'Pendiente ejecución UAT', '—']
            ],
            [28, 32, 22, 18]
          )
        ]
      }
    ]
  });

  return Buffer.from(await Packer.toBuffer(doc));
}
