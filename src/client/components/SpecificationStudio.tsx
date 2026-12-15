import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles,
  Upload
} from 'lucide-react';
import { api } from '../api.ts';
import type { CaseDetailResponse } from '../../shared/types.ts';

interface Props {
  detail: CaseDetailResponse;
  onSubmitReview: (payload: {
    reviewerName: string;
    decision: 'approved' | 'rejected' | 'changes_requested';
    comments: string;
  }) => Promise<void>;
}

const PLACEHOLDER_GUIDE = [
  '{{SPEC_CODE}}',
  '{{CASE_CODE}}',
  '{{TITLE}}',
  '{{MODULE}}',
  '{{WRICEF_CLASS}}',
  '{{REQUIREMENT}}',
  '{{OBJECTIVE}}',
  '{{BUSINESS_NEED}}',
  '{{PRODUCT}}',
  '{{RELEASE}}',
  '{{COUNTRY}}',
  '{{SCOPE}}',
  '{{EXCLUSIONS}}',
  '{{SOLUTION_CODE}}',
  '{{SOLUTION_TITLE}}',
  '{{SOLUTION_SUMMARY}}',
  '{{ALTERNATIVES_TABLE}}',
  '{{KNOWLEDGE_REFS}}',
  '{{FUNCTIONAL_RULES}}',
  '{{CONTROLS}}',
  '{{IMPACT_SUMMARY}}',
  '{{ASSUMPTIONS}}',
  '{{DEPENDENCIES}}',
  '{{RTM_TABLE}}',
  '{{UAT_CASES}}',
  '{{APPROVED_BY}}',
  '{{APPROVED_AT}}'
];

const SAMPLE_TEMPLATE = `# Especificación Funcional SAP (WRICEF) — {{SPEC_CODE}}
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

### 3.3 Análisis de Impacto
{{IMPACT_SUMMARY}}

## 4. Supuestos y Dependencias
{{ASSUMPTIONS}}
{{DEPENDENCIES}}

## 5. Matriz de Trazabilidad (RTM)
| REQ ID | Hallazgos | Evidencias | Alternativa | Escenarios UAT |
| --- | --- | --- | --- | --- |
{{RTM_TABLE}}

## 6. Casos de Uso y Escenarios de Prueba UAT
{{UAT_CASES}}
`;

type SpecSection =
  | 'documento'
  | 'template'
  | 'resumen'
  | 'reglas'
  | 'alcance'
  | 'trazabilidad';

function getWricefLabel(category?: string): string {
  if (category === 'standard_config') return 'C — Configuración Estándar SAP (Fit-to-Standard)';
  if (category === 'extension_z') return 'E / R — Extensibilidad / Desarrollo Z (WRICEF)';
  return 'B — Rediseño de Proceso / Operación Estándar';
}

function getScenarioBadge(type: string): { label: string; cls: string } {
  if (type === 'positive') {
    return { label: 'Positivo', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  }
  if (type === 'negative') {
    return { label: 'Negativo', cls: 'bg-rose-50 text-rose-800 border-rose-200' };
  }
  return { label: 'Excepción / Límite', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
}

export const SpecificationStudio: React.FC<Props> = ({ detail, onSubmitReview }) => {
  const [reviewerName, setReviewerName] = useState('Consultor Revisor Senior');
  const [comments, setComments] = useState(
    'Validado análisis XY, evidencia Fit-to-Standard y cobertura de impacto en nómina.'
  );
  const [activeSection, setActiveSection] = useState<SpecSection>('documento');
  const [exclusionsNote, setExclusionsNote] = useState(
    'No incluye desarrollos fuera del módulo confirmado ni modificaciones a períodos de nómina cerrados sin autorización expresa de Payroll y Auditoría.'
  );
  const [submitting, setSubmitting] = useState(false);

  // Estado para template personalizado y exportación
  const [customTemplate, setCustomTemplate] = useState<string>(SAMPLE_TEMPLATE);
  const [templateFileName, setTemplateFileName] = useState<string>('');
  const [renderedDocument, setRenderedDocument] = useState<string>('');
  const [renderingDoc, setRenderingDoc] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const spec = detail.functionalSpec;

  useEffect(() => {
    if (!detail.specUnlocked) {
      setRenderedDocument('');
      return;
    }
    let cancelled = false;
    setRenderingDoc(true);
    setDocError(null);
    api
      .renderCustomTemplate(detail.caseRecord.id, SAMPLE_TEMPLATE, exclusionsNote)
      .then((res) => {
        if (!cancelled) setRenderedDocument(res.renderedDocument);
      })
      .catch((err) => {
        if (!cancelled) setDocError(err instanceof Error ? err.message : 'Error generando documento');
      })
      .finally(() => {
        if (!cancelled) setRenderingDoc(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.caseRecord.id, detail.specUnlocked]);

  const handleDecision = async (decision: 'approved' | 'rejected' | 'changes_requested') => {
    setSubmitting(true);
    try {
      await onSubmitReview({ reviewerName, decision, comments });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateFromTemplate = async (tplOverride?: string) => {
    setRenderingDoc(true);
    setDocError(null);
    try {
      const res = await api.renderCustomTemplate(
        detail.caseRecord.id,
        tplOverride ?? customTemplate,
        exclusionsNote
      );
      setRenderedDocument(res.renderedDocument);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Error generando documento con template');
    } finally {
      setRenderingDoc(false);
    }
  };

  const handleUploadTemplateFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTemplateFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setCustomTemplate(text);
      void handleGenerateFromTemplate(text);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadMarkdown = async () => {
    let content = renderedDocument;
    if (!content) {
      try {
        const res = await api.renderCustomTemplate(detail.caseRecord.id, customTemplate, exclusionsNote);
        content = res.renderedDocument;
        setRenderedDocument(content);
      } catch (err) {
        setDocError(err instanceof Error ? err.message : 'No se pudo generar el archivo');
        return;
      }
    }
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FS-${detail.caseRecord.code}_Especificacion_Funcional.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDocx = async () => {
    setDownloadingDocx(true);
    setDocError(null);
    try {
      await api.downloadFunctionalSpecDocx(detail.caseRecord.id, detail.caseRecord.code, exclusionsNote);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'No se pudo generar el archivo Word (.docx)');
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handleDownloadSampleTemplate = () => {
    const blob = new Blob([SAMPLE_TEMPLATE], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TEMPLATE_ESPECIFICACION_SAP.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (!detail.specUnlocked || !spec) {
    const readinessLabel =
      detail.readiness.status === 'blocked'
        ? 'BLOQUEADO'
        : detail.readiness.status === 'ready_with_warnings'
          ? 'LISTO CON ADVERTENCIAS'
          : 'LISTO PARA REVISIÓN';
    return (
      <div className="space-y-5" data-testid="spec-studio-locked">
        <div
          data-testid="spec-locked-banner"
          className="p-6 rounded-2xl bg-[var(--bg-surface)] border-2 border-amber-300 dark:border-amber-700 space-y-4"
        >
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold">
                  Specification Studio bloqueado hasta aprobación humana vigente
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Readiness actual: <strong>{detail.readiness.score}%</strong>.{' '}
                  {detail.readiness.canApprove
                    ? 'El caso cumple los controles mínimos para ser revisado y aprobado.'
                    : 'Existen bloqueos críticos o preguntas obligatorias pendientes que impiden la aprobación.'}
                </p>
              </div>
            </div>
            <span
              data-testid="readiness-badge"
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                detail.readiness.status === 'blocked'
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {readinessLabel} ({detail.readiness.score}%)
            </span>
          </div>

          {detail.readiness.criticalBlockers.length > 0 && (
            <div
              data-testid="critical-blockers"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1"
            >
              <div className="text-xs font-bold text-rose-800 dark:text-rose-300">
                Bloqueos que impiden aprobar:
              </div>
              <ul className="list-disc pl-5 text-xs text-rose-700 dark:text-rose-200 space-y-0.5">
                {detail.readiness.criticalBlockers.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {detail.reviews.some((r) => r.isInvalidated) && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200">
              <strong>Aprobación anterior INVALIDADA:</strong>{' '}
              {detail.reviews.find((r) => r.isInvalidated)?.invalidationReason ||
                'Modificación material detectada tras la aprobación; se requiere nueva revisión.'}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div>
              <label htmlFor="reviewer-name-input" className="block text-xs font-semibold mb-1">
                Revisor responsable
              </label>
              <input
                id="reviewer-name-input"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                data-testid="reviewer-name-input"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              />
            </div>
            <div>
              <label htmlFor="review-comments-input" className="block text-xs font-semibold mb-1">
                Comentarios de revisión / dictamen
              </label>
              <input
                id="review-comments-input"
                type="text"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                data-testid="review-comments-input"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={!detail.readiness.canApprove || submitting}
              onClick={() => handleDecision('approved')}
              data-testid="approve-case-btn"
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition ${
                detail.readiness.canApprove
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Aprobar Especificación Funcional
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDecision('changes_requested')}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Solicitar cambios
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDecision('rejected')}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              Rechazar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { caseRecord, alternatives, findings, matchedKnowledge, impact, readiness, answers, uatScenarios } = detail;
  const specCode = `FS-${caseRecord.code}`;
  const approvedDate = spec.approvedAt ? spec.approvedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const sapObjects = Array.from(new Set(matchedKnowledge.flatMap((k) => k.imgObjects)));
  const verifiedKnowledge = matchedKnowledge.filter((k) => k.verificationStatus === 'verified');
  const nonVerifiedKnowledge = matchedKnowledge.filter((k) => k.verificationStatus !== 'verified');
  const assumptions = findings.filter((f) => f.kind === 'assumption');
  const risks = findings.filter((f) => f.kind === 'risk' || f.severity === 'high' || f.severity === 'critical');

  return (
    <div className="space-y-4" data-testid="spec-unlocked-panel">
      {/* Cabecera de acción (se oculta al imprimir PDF) */}
      <div className="no-print p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold">
              Specification Studio — {specCode} ({caseRecord.title})
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Aprobado por <strong>{spec.approvedBy}</strong> · {approvedDate} · Estándar SAP Activate / WRICEF
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={downloadingDocx}
            onClick={handleDownloadDocx}
            data-testid="download-docx-spec-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#0B1F3A] text-white hover:bg-blue-900 cursor-pointer disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4 text-cyan-300" />
            {downloadingDocx ? 'Generando Word...' : 'Descargar Word (.docx)'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            data-testid="print-pdf-spec-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-500 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            data-testid="download-custom-spec-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Markdown (.md)
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('template')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Upload className="w-4 h-4 text-blue-600" />
            Template
          </button>
        </div>
      </div>

      {/* Navegación por secciones */}
      <div className="no-print flex flex-wrap gap-1.5">
        {(
          [
            ['documento', 'Diseño Funcional SAP (PDF / Word)'],
            ['template', 'Subir / Editar Template'],
            ['resumen', 'Resumen y Solución'],
            ['reglas', 'Reglas y Controles'],
            ['alcance', 'Alcance y Exclusiones'],
            ['trazabilidad', 'Matriz RTM']
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveSection(id)}
            data-testid={`spec-sec-${id}`}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              activeSection === id
                ? 'bg-[#0B1F3A] text-white'
                : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {docError && (
        <div role="alert" className="no-print p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {docError}
        </div>
      )}

      {/* DOCUMENTO CORPORATIVO SAP (Vista previa limpia + Impresión PDF A4) */}
      {activeSection === 'documento' && (
        <article
          id="sap-functional-spec-print-sheet"
          data-testid="rendered-functional-document"
          className="sap-doc-sheet bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-7"
        >
          {/* Portada / Encabezado Corporativo SAP */}
          <div className="sap-print-avoid-break rounded-xl bg-[#0B1F3A] text-white p-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold tracking-wider uppercase text-cyan-300">
              <span>Especificación Funcional SAP · Metodología SAP Activate / WRICEF</span>
              <span>Estado: Aprobado Vigente · v1.0</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold leading-snug">
              {specCode}: {caseRecord.title}
            </h1>
            <p className="text-xs text-slate-200">
              {caseRecord.context.product} ({caseRecord.context.release || 'Release por confirmar'}) · Módulo{' '}
              {caseRecord.context.module} · País / Localización: {caseRecord.context.country || 'AR'} · Readiness{' '}
              {readiness.score}%
            </p>
          </div>

          {/* Ficha de Control del Documento */}
          <section className="sap-print-avoid-break space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              Control del Documento y Metadatos
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse border border-slate-300">
                <tbody>
                  <tr className="bg-slate-50">
                    <td className="border border-slate-300 px-3 py-2 font-semibold w-1/3">ID Especificación / Caso</td>
                    <td className="border border-slate-300 px-3 py-2 font-mono">
                      {specCode} ({caseRecord.code})
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">Módulo y Producto SAP</td>
                    <td className="border border-slate-300 px-3 py-2">
                      {caseRecord.context.module} · {caseRecord.context.product} (
                      {caseRecord.context.release || 'Por confirmar'})
                    </td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="border border-slate-300 px-3 py-2 font-semibold">Clasificación WRICEF</td>
                    <td className="border border-slate-300 px-3 py-2 font-semibold text-blue-800">
                      {getWricefLabel(spec.selectedAlternative.category)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">Aprobado por / Fecha</td>
                    <td className="border border-slate-300 px-3 py-2">
                      {spec.approvedBy} · {approvedDate}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 1. Resumen Ejecutivo y Contexto */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              1. Resumen Ejecutivo y Contexto de Negocio
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-bold text-slate-700">1.1 Requerimiento Solicitado (Y)</div>
                <p className="text-slate-700 leading-relaxed">{caseRecord.requirementRaw}</p>
              </div>
              <div className="p-3.5 rounded-lg bg-blue-50/70 border border-blue-200 space-y-1">
                <div className="font-bold text-blue-900">1.2 Necesidad Real Validada (X)</div>
                <p className="text-slate-800 leading-relaxed">{spec.businessNeed}</p>
              </div>
            </div>
            <div className="text-xs space-y-1.5 leading-relaxed">
              <p>
                <strong>Objetivo de negocio:</strong>{' '}
                {caseRecord.businessGoal || 'Optimizar el proceso con trazabilidad y cumplimiento normativo.'}
              </p>
              <p>
                <strong>Alcance (In-Scope):</strong> {caseRecord.context.scope || 'Definido según estructura del caso.'}
              </p>
              <p>
                <strong>Exclusiones (Out-of-Scope):</strong> {exclusionsNote}
              </p>
              <p>
                <strong>Stakeholders:</strong> {caseRecord.context.stakeholders || 'RRHH, Nómina y TI SAP'}
              </p>
            </div>
          </section>

          {/* 2. Arquitectura Funcional y Fit-to-Standard */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              2. Arquitectura Funcional y Decisión Fit-to-Standard
            </h2>
            <div className="sap-print-avoid-break p-4 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs space-y-1.5">
              <div className="font-bold text-emerald-900">
                2.1 Solución Aprobada: {spec.selectedAlternative.code} — {spec.selectedAlternative.title}
              </div>
              <p className="text-slate-800">{spec.selectedAlternative.summary}</p>
              <p className="text-slate-700">
                <strong>Justificación Fit-to-Standard:</strong> {spec.selectedAlternative.rationale}
              </p>
              <p className="text-slate-600">
                Impacto: <strong>{spec.selectedAlternative.impactLevel.toUpperCase()}</strong> · Esfuerzo estimado:{' '}
                <strong>{spec.selectedAlternative.effortQualitative}</strong>
              </p>
            </div>

            <div className="sap-print-avoid-break space-y-1.5">
              <h3 className="text-xs font-bold text-slate-800">2.2 Comparativa de Alternativas Evaluadas</h3>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-[#0B1F3A] text-white text-left">
                    <th className="border border-slate-300 px-2.5 py-1.5">Código</th>
                    <th className="border border-slate-300 px-2.5 py-1.5">Categoría</th>
                    <th className="border border-slate-300 px-2.5 py-1.5">Alternativa</th>
                    <th className="border border-slate-300 px-2.5 py-1.5">Impacto</th>
                    <th className="border border-slate-300 px-2.5 py-1.5">Esfuerzo</th>
                    <th className="border border-slate-300 px-2.5 py-1.5">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {alternatives.map((a) => (
                    <tr key={a.id} className={a.code === spec.selectedAlternative.code ? 'bg-emerald-50/70' : ''}>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-semibold">{a.code}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5">
                        {a.category === 'standard_config'
                          ? 'Estándar SAP'
                          : a.category === 'extension_z'
                            ? 'Extensión / Z'
                            : 'Proceso'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{a.title}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{a.impactLevel.toUpperCase()}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{a.effortQualitative}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                        {a.code === spec.selectedAlternative.code ? 'SELECCIONADA' : 'Descartada'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 text-xs">
              <h3 className="font-bold text-slate-800">2.3 Objetos SAP y Referencias de Conocimiento</h3>
              <p>
                <strong>Objetos / Vistas IMG / Tablas:</strong>{' '}
                {sapObjects.length ? sapObjects.join(', ') : 'A confirmar en ambiente DEV (SPRO / IMG).'}
              </p>
              <ul className="list-disc pl-5 space-y-1">
                {verifiedKnowledge.map((k) => (
                  <li key={k.id}>
                    <strong>[{k.code} · VERIFICADO]</strong> {k.title}: {k.standardCapability}{' '}
                    <span className="text-slate-500">({k.sourceTitle})</span>
                  </li>
                ))}
                {nonVerifiedKnowledge.map((k) => (
                  <li key={k.id}>
                    <strong>[{k.code} · HIPÓTESIS]</strong> {k.title}: {k.standardCapability}{' '}
                    <span className="text-slate-500">(Validar en sistema cliente)</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 3. Diseño Funcional Detallado y Reglas de Negocio */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              3. Diseño Funcional Detallado, Reglas de Negocio e Impacto
            </h2>

            <div className="sap-print-avoid-break space-y-1.5">
              <h3 className="text-xs font-bold text-slate-800">3.1 Reglas de Negocio y Lógica Funcional</h3>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-[#0B1F3A] text-white text-left">
                    <th className="border border-slate-300 px-2.5 py-1.5 w-24">ID Regla</th>
                    <th className="border border-slate-300 px-2.5 py-1.5">Descripción Funcional / Criterio</th>
                  </tr>
                </thead>
                <tbody>
                  {spec.functionalRules.map((r, idx) => (
                    <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50' : ''}>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-semibold">
                        RN-{String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{r}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="text-xs space-y-1">
              <h3 className="font-bold text-slate-800">3.2 Controles, Excepciones y Manejo de Errores</h3>
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                {spec.exceptionsAndControls.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>

            <div className="sap-print-avoid-break space-y-1.5">
              <h3 className="text-xs font-bold text-slate-800">3.3 Análisis de Impacto SAP</h3>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <tbody>
                  <tr className="bg-slate-50">
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold w-1/3">Nómina (Payroll)</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{impact.payrollImpact}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">Retroactividad</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{impact.retroactivityImpact}</td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">Integración EC – ECP</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{impact.ecEcpIntegration}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">Cumplimiento País</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{impact.countryCompliance}</td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">Revisiones Especializadas</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">
                      {impact.specialistReviewsRequired.join(', ') || 'No requeridas'}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="text-[11px] italic text-slate-600">{impact.normativeDisclaimer}</p>
            </div>
          </section>

          {/* 4. Seguridad, Autorizaciones, Supuestos y Dependencias */}
          <section className="sap-print-avoid-break space-y-3 text-xs">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              4. Seguridad, Autorizaciones, Supuestos y Dependencias
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg border border-slate-200 space-y-1">
                <div className="font-bold text-slate-800">Seguridad y Auditoría SAP</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  <li>Validar roles y objetos de autorización (P_ORGIN / P_PERNR / RBP) previo a QA.</li>
                  <li>Garantizar Change Documents / Audit Trail sobre datos maestros y parámetros.</li>
                </ul>
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 space-y-1">
                <div className="font-bold text-slate-800">Supuestos, Dependencias y Riesgos</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {spec.selectedAlternative.prerequisites.map((p, i) => (
                    <li key={`pre-${i}`}>Prerrequisito: {p}</li>
                  ))}
                  {assumptions.map((a) => (
                    <li key={a.id}>
                      [{a.code}] {a.title}
                    </li>
                  ))}
                  {risks.map((r) => (
                    <li key={r.id}>
                      Riesgo [{r.code}]: {r.title}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {answers.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="font-bold text-slate-800">Decisiones Confirmadas en Entrevista Discovery</h3>
                <table className="w-full text-xs border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 text-left">
                      <th className="border border-slate-300 px-2.5 py-1.5">Capa</th>
                      <th className="border border-slate-300 px-2.5 py-1.5">Pregunta</th>
                      <th className="border border-slate-300 px-2.5 py-1.5">Respuesta Confirmada</th>
                    </tr>
                  </thead>
                  <tbody>
                    {answers.map((ans) => (
                      <tr key={ans.id}>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-mono">{ans.layer}</td>
                        <td className="border border-slate-300 px-2.5 py-1.5">{ans.questionText}</td>
                        <td className="border border-slate-300 px-2.5 py-1.5">
                          {ans.clarification || ans.answerValue}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 5. Matriz de Trazabilidad (RTM) */}
          <section className="sap-print-avoid-break space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              5. Matriz de Trazabilidad de Requerimientos (RTM)
            </h2>
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-[#0B1F3A] text-white text-left">
                  <th className="border border-slate-300 px-2.5 py-1.5">REQ ID</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Hallazgos</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Evidencias</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Alternativa</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Escenarios UAT</th>
                </tr>
              </thead>
              <tbody>
                {spec.traceabilityMatrix.map((row, idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-semibold">{row.reqId}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{row.findingCodes.join(', ') || '—'}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{row.evidenceCodes.join(', ') || '—'}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono">{row.altCode}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                      {row.uatCodes.join(', ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* 6. Casos de Uso y Escenarios de Prueba UAT */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              6. Casos de Uso y Escenarios de Prueba UAT ({uatScenarios.length})
            </h2>
            <div className="space-y-3">
              {uatScenarios.map((u) => {
                const badge = getScenarioBadge(u.scenarioType);
                return (
                  <div
                    key={u.id}
                    className="sap-print-avoid-break p-3.5 rounded-lg border border-slate-300 bg-slate-50/40 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-[#0B1F3A]">
                        {u.code} — {u.title}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {u.traceReqId} · {u.traceAltId} · {u.traceFindingId}
                        </span>
                      </div>
                    </div>
                    <p className="text-slate-700">
                      <strong>Precondiciones:</strong> {u.preconditions}
                    </p>
                    <div>
                      <strong>Pasos de ejecución:</strong>
                      <ol className="list-decimal pl-5 mt-0.5 space-y-0.5 text-slate-700">
                        {u.steps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    </div>
                    <p className="text-emerald-900 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1">
                      <strong>Resultado esperado:</strong> {u.expectedResult}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 7. Plan de Cutover y Aprobación (Sign-Off) */}
          <section className="sap-print-avoid-break space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1F3A] border-b-2 border-blue-600 pb-1">
              7. Puesta en Producción (Cutover) y Firmas de Aprobación (Sign-Off)
            </h2>
            <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
              <li>Transporte secuencial DEV → QA → PRD verificando dependencias de tabla/esquema.</li>
              <li>Ejecución de prueba paralela en QA previo a firma de aceptación UAT.</li>
            </ul>
            <table className="w-full text-xs border-collapse border border-slate-300 mt-2">
              <thead>
                <tr className="bg-[#0B1F3A] text-white text-left">
                  <th className="border border-slate-300 px-2.5 py-1.5">Rol</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Responsable</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Estado</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Fecha</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">Consultor Funcional SAP</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">Equipo Discovery FDE</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">Emitido</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">{approvedDate}</td>
                </tr>
                <tr className="bg-slate-50">
                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">Revisor / Arquitecto SAP</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">{spec.approvedBy}</td>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold text-emerald-700">
                    Aprobado Vigente
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5">{approvedDate}</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">Product Owner / Negocio</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">A confirmar en UAT</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">Pendiente ejecución UAT</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">—</td>
                </tr>
              </tbody>
            </table>
          </section>
        </article>
      )}

      {/* SUBIR / EDITAR TEMPLATE PERSONALIZADO */}
      {activeSection === 'template' && (
        <div className="no-print p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-blue-600" />
                Template Personalizado de Especificación Funcional (Opcional)
              </h4>
              <p className="text-xs text-[var(--text-secondary)]">
                Subí un archivo <code>.md</code>, <code>.txt</code> o <code>.html</code> con placeholders SAP o editá la
                plantilla para exportar tu propio formato Markdown.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadSampleTemplate}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Descargar Template Ejemplo
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Subir Archivo Template
                <input
                  type="file"
                  accept=".md,.txt,.html,text/markdown,text/plain,text/html"
                  onChange={handleUploadTemplateFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {templateFileName && (
            <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              Archivo cargado: <strong>{templateFileName}</strong>
            </div>
          )}

          <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-[11px] space-y-1">
            <div className="font-bold">Variables disponibles para tu Template:</div>
            <div className="flex flex-wrap gap-1.5 font-mono">
              {PLACEHOLDER_GUIDE.map((ph) => (
                <span
                  key={ph}
                  className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                >
                  {ph}
                </span>
              ))}
            </div>
          </div>

          <textarea
            aria-label="Editor de template de especificación funcional"
            rows={12}
            value={customTemplate}
            onChange={(e) => setCustomTemplate(e.target.value)}
            className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-mono"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleGenerateFromTemplate()}
              disabled={renderingDoc}
              data-testid="render-template-btn"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#0B1F3A] text-white hover:bg-blue-900 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              {renderingDoc ? 'Generando...' : 'Generar Markdown con este Template'}
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar Resultado (.md)
            </button>
          </div>
        </div>
      )}

      {activeSection === 'resumen' && (
        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <FileText className="w-4 h-4 text-blue-600" />
            Necesidad de Negocio (X) y Solución Seleccionada
          </div>
          <p>{spec.businessNeed}</p>
          <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] space-y-1">
            <div className="font-bold">
              {spec.selectedAlternative.code} — {spec.selectedAlternative.title}
            </div>
            <p className="text-[var(--text-secondary)]">{spec.selectedAlternative.summary}</p>
            <p className="text-[var(--text-secondary)]">
              <strong>Justificación:</strong> {spec.selectedAlternative.rationale}
            </p>
          </div>
        </div>
      )}

      {activeSection === 'reglas' && (
        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4 text-xs">
          <div>
            <h4 className="font-bold text-sm mb-2">Reglas Funcionales</h4>
            <ul className="list-disc pl-5 space-y-1">
              {spec.functionalRules.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-sm mb-2">Controles y Excepciones</h4>
            <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)]">
              {spec.exceptionsAndControls.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {activeSection === 'alcance' && (
        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3 text-xs">
          <h4 className="font-bold text-sm">Alcance, Exclusiones y Dependencias</h4>
          <p>
            <strong>Producto / Release / País:</strong> {spec.scopeAndContext.product} ·{' '}
            {spec.scopeAndContext.release || 'Sin confirmar'} · {spec.scopeAndContext.country}
          </p>
          <p>
            <strong>Alcance organizativo:</strong> {spec.scopeAndContext.scope || 'Definido en contexto'}
          </p>
          <div>
            <label htmlFor="spec-exclusions" className="block font-semibold mb-1">
              Exclusiones explícitas (editables)
            </label>
            <textarea
              id="spec-exclusions"
              rows={2}
              value={exclusionsNote}
              onChange={(e) => setExclusionsNote(e.target.value)}
              className="w-full p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
            />
          </div>
        </div>
      )}

      {activeSection === 'trazabilidad' && (
        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
          <h4 className="font-bold text-sm mb-3">Matriz de Trazabilidad Requerimiento ↔ Evidencia ↔ UAT</h4>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="py-2 pr-3">REQ ID</th>
                <th className="py-2 pr-3">Hallazgos</th>
                <th className="py-2 pr-3">Evidencias</th>
                <th className="py-2 pr-3">Alternativa</th>
                <th className="py-2">Escenarios UAT</th>
              </tr>
            </thead>
            <tbody>
              {spec.traceabilityMatrix.map((row, i) => (
                <tr key={i} className="border-b border-[var(--border-subtle)]">
                  <td className="py-2 pr-3 font-mono font-semibold">{row.reqId}</td>
                  <td className="py-2 pr-3">{row.findingCodes.join(', ') || '—'}</td>
                  <td className="py-2 pr-3">{row.evidenceCodes.join(', ') || '—'}</td>
                  <td className="py-2 pr-3 font-mono">{row.altCode}</td>
                  <td className="py-2 font-mono">{row.uatCodes.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
