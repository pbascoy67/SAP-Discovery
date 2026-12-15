import React, { useState } from 'react';
import { Download, FileText, Lock, Printer, ShieldAlert, Unlock } from 'lucide-react';
import type { CaseDetailResponse } from '../../shared/types.js';

interface Props {
  detail: CaseDetailResponse;
  onSubmitReview: (payload: {
    reviewerName: string;
    decision: 'approved' | 'rejected' | 'changes_requested';
    comments: string;
  }) => Promise<void>;
}

export const SpecificationStudio: React.FC<Props> = ({ detail, onSubmitReview }) => {
  const [reviewerName, setReviewerName] = useState('Consultor Revisor Senior');
  const [reviewComments, setReviewComments] = useState('');
  const [activeSection, setActiveSection] = useState<
    'resumen' | 'reglas' | 'alcance' | 'trazabilidad'
  >('resumen');
  const [exclusionsNote, setExclusionsNote] = useState(
    'No incluye desarrollos fuera del módulo confirmado ni modificaciones a períodos cerrados sin aprobación de Payroll.'
  );

  return (
    <div data-testid="specification-studio" className="space-y-6">
      {/* Readiness Determinístico */}
      <section className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold">
              Readiness Determinístico (v{detail.readiness.ruleVersion}) y Control de Aprobación
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Un bloqueo crítico o hipótesis sin confirmar impide alcanzar 100% y bloquea la
              aprobación.
            </p>
          </div>
          <span
            data-testid="readiness-badge"
            className={`text-xs font-bold px-3 py-1 rounded-full border ${
              detail.readiness.canApprove
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300'
            }`}
          >
            {detail.readiness.score}% ·{' '}
            {detail.readiness.canApprove ? 'LISTO PARA REVISIÓN' : 'BLOQUEADO'}
          </span>
        </div>

        {detail.readiness.criticalBlockers.length > 0 && (
          <div
            data-testid="critical-blockers"
            className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 space-y-1"
          >
            <strong className="flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              Bloqueos críticos activos:
            </strong>
            <ul className="list-disc pl-5">
              {detail.readiness.criticalBlockers.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {detail.readiness.criteria.map((c) => (
            <div
              key={c.id}
              className={`p-3 rounded-lg border text-xs ${
                c.passed
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>
                  {c.passed ? '✓' : '✗'} {c.label}
                </span>
                <span>{c.weight}%</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1">{c.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Revisión Humana Auditable */}
      <section className="no-print p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
        <h4 className="text-sm font-bold">Revisión Humana y Auditoría</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="rev-name" className="block text-xs font-semibold mb-1">
              Nombre del revisor
            </label>
            <input
              id="rev-name"
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            />
          </div>
          <div>
            <label htmlFor="rev-comments" className="block text-xs font-semibold mb-1">
              Comentarios de revisión / dictamen
            </label>
            <input
              id="rev-comments"
              type="text"
              value={reviewComments}
              onChange={(e) => setReviewComments(e.target.value)}
              placeholder="Ej. Validado Fit-to-Standard con equipo PT/PY."
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!detail.readiness.canApprove}
            onClick={() =>
              onSubmitReview({
                reviewerName,
                decision: 'approved',
                comments: reviewComments || 'Aprobado en Specification Studio'
              })
            }
            data-testid="approve-case-btn"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
          >
            Aprobar Diagnóstico y Desbloquear Especificación / UAT
          </button>
          <button
            type="button"
            onClick={() =>
              onSubmitReview({
                reviewerName,
                decision: 'changes_requested',
                comments: reviewComments || 'Se solicitan ajustes adicionales'
              })
            }
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 cursor-pointer"
          >
            Solicitar Cambios
          </button>
          <button
            type="button"
            onClick={() =>
              onSubmitReview({
                reviewerName,
                decision: 'rejected',
                comments: reviewComments || 'Rechazado por inconsistencias funcionales'
              })
            }
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-100 text-rose-900 hover:bg-rose-200 cursor-pointer"
          >
            Rechazar
          </button>
        </div>

        {detail.reviews.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold">Historial de revisiones:</p>
            {detail.reviews.map((r) => (
              <div
                key={r.id}
                className="text-xs p-2.5 rounded-lg bg-[var(--bg-subtle)] flex flex-wrap justify-between gap-2"
              >
                <span>
                  <strong>{r.decision.toUpperCase()}</strong> por {r.reviewerName} — {r.comments}
                </span>
                {r.isInvalidated && (
                  <span className="text-rose-600 font-bold">
                    INVALIDADA ({r.invalidationReason})
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Specification Studio Document */}
      <section className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            Specification Studio
          </h4>
          <div className="no-print flex flex-wrap gap-2">
            <a
              href={`/api/cases/${detail.caseRecord.id}/export/markdown`}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
            >
              <Download className="w-3.5 h-3.5" />
              Markdown
            </a>
            <a
              href={`/api/cases/${detail.caseRecord.id}/export/json`}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
            </button>
          </div>
        </div>

        {!detail.specUnlocked || !detail.functionalSpec ? (
          <div
            data-testid="spec-locked-banner"
            className="p-5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs flex items-center gap-3"
          >
            <Lock className="w-5 h-5 text-slate-500 shrink-0" />
            <div>
              <p className="font-bold">
                Especificación Funcional definitiva bloqueada (Borrador no aprobado)
              </p>
              <p className="text-[var(--text-secondary)] mt-0.5">
                La especificación trazable y exportación UAT se desbloquean únicamente tras una
                aprobación humana vigente sin bloqueos críticos.
              </p>
            </div>
          </div>
        ) : (
          <div data-testid="spec-unlocked-panel" className="space-y-4">
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <Unlock className="w-4 h-4 shrink-0" />
              <span>
                <strong>Especificación Funcional Aprobada</strong> — Por{' '}
                {detail.functionalSpec.approvedBy}
              </span>
            </div>

            {/* Navegación por secciones */}
            <div className="no-print flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2">
              {(
                [
                  ['resumen', 'Resumen y Necesidad'],
                  ['reglas', 'Reglas de Negocio'],
                  ['alcance', 'Alcance, Exclusiones y Supuestos'],
                  ['trazabilidad', 'Matriz de Trazabilidad']
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveSection(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    activeSection === key
                      ? 'bg-blue-600 text-white'
                      : 'bg-[var(--bg-subtle)] hover:opacity-80'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeSection === 'resumen' && (
              <div className="space-y-2 text-xs">
                <h5 className="font-bold text-sm">{detail.functionalSpec.title}</h5>
                <p>
                  <strong>Necesidad de negocio (X):</strong> {detail.functionalSpec.businessNeed}
                </p>
                <p>
                  <strong>Alternativa aprobada:</strong>{' '}
                  {detail.functionalSpec.selectedAlternative.code} —{' '}
                  {detail.functionalSpec.selectedAlternative.title}
                </p>
              </div>
            )}

            {activeSection === 'reglas' && (
              <ul className="list-disc pl-5 text-xs space-y-1.5">
                {detail.functionalSpec.functionalRules.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
                {detail.functionalSpec.exceptionsAndControls.map((e, i) => (
                  <li key={`e-${i}`} className="text-amber-700 dark:text-amber-300">
                    {e}
                  </li>
                ))}
              </ul>
            )}

            {activeSection === 'alcance' && (
              <div className="space-y-3 text-xs">
                <p>
                  <strong>Alcance organizativo:</strong>{' '}
                  {detail.functionalSpec.scopeAndContext.scope || 'Definido en contexto'}
                </p>
                <div>
                  <label htmlFor="spec-exclusions" className="block font-semibold mb-1">
                    Exclusiones (edición controlada para vista previa):
                  </label>
                  <textarea
                    id="spec-exclusions"
                    rows={2}
                    value={exclusionsNote}
                    onChange={(e) => setExclusionsNote(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  />
                </div>
              </div>
            )}

            {activeSection === 'trazabilidad' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] text-left">
                      <th className="p-2 border border-[var(--border-subtle)]">REQ</th>
                      <th className="p-2 border border-[var(--border-subtle)]">Hallazgos</th>
                      <th className="p-2 border border-[var(--border-subtle)]">Evidencias</th>
                      <th className="p-2 border border-[var(--border-subtle)]">Alternativa</th>
                      <th className="p-2 border border-[var(--border-subtle)]">UAT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.functionalSpec.traceabilityMatrix.map((row) => (
                      <tr key={row.reqId}>
                        <td className="p-2 border border-[var(--border-subtle)] font-mono">
                          {row.reqId}
                        </td>
                        <td className="p-2 border border-[var(--border-subtle)] font-mono">
                          {row.findingCodes.join(', ')}
                        </td>
                        <td className="p-2 border border-[var(--border-subtle)] font-mono">
                          {row.evidenceCodes.join(', ')}
                        </td>
                        <td className="p-2 border border-[var(--border-subtle)] font-mono">
                          {row.altCode}
                        </td>
                        <td className="p-2 border border-[var(--border-subtle)] font-mono">
                          {row.uatCodes.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
