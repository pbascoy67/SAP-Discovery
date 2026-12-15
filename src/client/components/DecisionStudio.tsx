import React, { useState } from 'react';
import { Check, Layers, ShieldAlert } from 'lucide-react';
import type { CaseDetailResponse } from '../../shared/types.js';

interface Props {
  detail: CaseDetailResponse;
  onSelectAlternative: (altCode: string, exceptionJustification?: string) => Promise<void>;
}

const CAT_BADGE: Record<string, { label: string; cls: string }> = {
  standard_config: {
    label: 'Estándar SAP / Configuración',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
  },
  process_redesign: {
    label: 'Rediseño de Proceso',
    cls: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'
  },
  extension_z: {
    label: 'Desarrollo Z / Extensibilidad',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
  }
};

export const DecisionStudio: React.FC<Props> = ({ detail, onSelectAlternative }) => {
  const zAlt = detail.alternatives.find((a) => a.category === 'extension_z');
  const [exceptionJust, setExceptionJust] = useState(zAlt?.exceptionJustification || '');
  const releaseUnknown =
    !detail.caseRecord.context.release.trim() ||
    detail.caseRecord.context.release.trim().toLowerCase() === 'no sé';

  return (
    <div data-testid="decision-studio" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold">Solution Decision Studio</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Comparación estructural manteniendo el contexto del requerimiento ({detail.caseRecord.code}).
            Sin evidencia de release no se asume disponibilidad.
          </p>
        </div>
      </div>

      {/* Comparador de Alternativas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {detail.alternatives.map((alt) => {
          const cat = CAT_BADGE[alt.category] || CAT_BADGE.standard_config;
          return (
            <article
              key={alt.id}
              data-testid={`alt-card-${alt.code}`}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-4 bg-[var(--bg-surface)] ${
                alt.isRecommended
                  ? 'border-blue-600 ring-2 ring-blue-600/15'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-blue-600">{alt.code}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${cat.cls}`}>
                    {cat.label}
                  </span>
                </div>

                <h4 className="text-sm font-bold leading-snug">{alt.title}</h4>
                <p className="text-xs text-[var(--text-secondary)]">{alt.summary}</p>

                <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-[var(--bg-subtle)]">
                  <div>
                    <span className="block text-[var(--text-secondary)]">Aplicabilidad</span>
                    <strong>{detail.caseRecord.context.product}</strong>
                  </div>
                  <div>
                    <span className="block text-[var(--text-secondary)]">Release</span>
                    <strong>
                      {releaseUnknown ? 'No confirmado' : detail.caseRecord.context.release}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[var(--text-secondary)]">Impacto</span>
                    <strong className="uppercase">{alt.impactLevel}</strong>
                  </div>
                  <div>
                    <span className="block text-[var(--text-secondary)]">Complejidad</span>
                    <strong>{alt.effortQualitative}</strong>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div>
                    <strong className="text-emerald-700 dark:text-emerald-400">Ventajas:</strong>
                    <ul className="list-disc pl-4 text-[11px] text-[var(--text-secondary)]">
                      {alt.pros.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <strong className="text-amber-700 dark:text-amber-400">Desventajas / Riesgos:</strong>
                    <ul className="list-disc pl-4 text-[11px] text-[var(--text-secondary)]">
                      {[...alt.cons, ...alt.risks].map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <strong>Prerequisitos / No confirmado:</strong>
                    <ul className="list-disc pl-4 text-[11px] text-[var(--text-secondary)]">
                      {[...alt.prerequisites, ...alt.assumptions].map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-[11px] font-mono text-cyan-700 dark:text-cyan-300">
                    Evidencias: {alt.evidenceCodes.join(', ') || 'Pendiente'}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                {alt.category === 'extension_z' && (
                  <div>
                    <label
                      htmlFor="z-exception-input"
                      className="block text-[11px] font-semibold mb-1"
                    >
                      Justificación de excepción Fit-to-Standard
                    </label>
                    <input
                      id="z-exception-input"
                      type="text"
                      value={exceptionJust}
                      onChange={(e) => setExceptionJust(e.target.value)}
                      placeholder="Explicá por qué el estándar no es viable..."
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onSelectAlternative(
                      alt.code,
                      alt.category === 'extension_z' ? exceptionJust : ''
                    )
                  }
                  className={`w-full py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    alt.isRecommended
                      ? 'bg-blue-600 text-white'
                      : 'bg-[var(--bg-subtle)] hover:bg-blue-600 hover:text-white'
                  }`}
                >
                  {alt.isRecommended && <Check className="w-3.5 h-3.5" />}
                  {alt.isRecommended ? 'Alternativa Recomendada' : 'Seleccionar alternativa'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Mapa de Impacto */}
      <section className="p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
        <h4 className="text-sm font-bold flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-600" />
          Mapa de Impacto Funcional, Nómina, EC–ECP y Retroactividad
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[var(--bg-subtle)]">
            <strong className="block mb-1">Nómina (PY)</strong>
            <p className="text-[var(--text-secondary)]">{detail.impact.payrollImpact}</p>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-subtle)]">
            <strong className="block mb-1">Retroactividad (IT0003 / PT60)</strong>
            <p className="text-[var(--text-secondary)]">{detail.impact.retroactivityImpact}</p>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-subtle)]">
            <strong className="block mb-1">Integración EC–ECP</strong>
            <p className="text-[var(--text-secondary)]">{detail.impact.ecEcpIntegration}</p>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-subtle)]">
            <strong className="block mb-1">Revisiones Especializadas</strong>
            <ul className="list-disc pl-4 text-[var(--text-secondary)]">
              {detail.impact.specialistReviewsRequired.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{detail.impact.normativeDisclaimer}</span>
        </div>
      </section>
    </div>
  );
};
