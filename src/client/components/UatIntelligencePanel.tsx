import React, { useState } from 'react';
import { CheckSquare, Download, Lock, ShieldCheck } from 'lucide-react';
import type { CaseDetailResponse } from '../../shared/types.js';

interface Props {
  detail: CaseDetailResponse;
}

export const UatIntelligencePanel: React.FC<Props> = ({ detail }) => {
  const [executedIds, setExecutedIds] = useState<Record<string, boolean>>({});

  if (!detail.specUnlocked) {
    return (
      <div
        data-testid="uat-locked-panel"
        className="p-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs flex items-center gap-3"
      >
        <Lock className="w-5 h-5 text-slate-500 shrink-0" />
        <div>
          <h3 className="text-sm font-bold">UAT Intelligence bloqueado hasta aprobación</h3>
          <p className="text-[var(--text-secondary)] mt-1">
            Aprobá el diagnóstico en Specification Studio para generar los escenarios UAT
            trazables (positivos, negativos y de excepción) y habilitar la exportación CSV.
          </p>
        </div>
      </div>
    );
  }

  const total = detail.uatScenarios.length;
  const executedCount = detail.uatScenarios.filter((u) => executedIds[u.code]).length;
  const posCount = detail.uatScenarios.filter((u) => u.scenarioType === 'positive').length;
  const negCount = detail.uatScenarios.filter((u) => u.scenarioType === 'negative').length;
  const excCount = detail.uatScenarios.filter((u) => u.scenarioType === 'exception').length;

  return (
    <div data-testid="uat-intelligence" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            UAT Intelligence — Cobertura y Trazabilidad
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Distingue escenarios <strong>generados</strong> de escenarios{' '}
            <strong>ejecutados manualmente</strong> en QAS.
          </p>
        </div>
        <a
          href={`/api/cases/${detail.caseRecord.id}/export/uat.csv`}
          data-testid="export-uat-csv"
          className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar UAT CSV (UTF-8)
        </a>
      </div>

      {/* Mapa de cobertura visual */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <span className="text-[var(--text-secondary)]">Generados</span>
          <p className="text-xl font-bold mt-0.5">{total}</p>
        </div>
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <span className="text-[var(--text-secondary)]">Ejecutados en QAS</span>
          <p className="text-xl font-bold text-emerald-600 mt-0.5">
            {executedCount} / {total}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <span className="text-[var(--text-secondary)]">Positivos / Negativos</span>
          <p className="text-xl font-bold mt-0.5">
            {posCount} / {negCount}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <span className="text-[var(--text-secondary)]">Excepción / Regresión</span>
          <p className="text-xl font-bold mt-0.5">{excCount}</p>
        </div>
      </div>

      {/* Lista de escenarios */}
      <div className="space-y-3">
        {detail.uatScenarios.map((u) => {
          const isExec = Boolean(executedIds[u.code]);
          return (
            <article
              key={u.id}
              data-testid={`uat-row-${u.code}`}
              className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono font-bold">
                  <span className="text-blue-600">{u.code}</span>
                  <span className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px]">
                    {u.scenarioType.toUpperCase()}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      isExec
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {isExec ? 'EJECUTADO' : 'GENERADO (PENDIENTE EJECUCIÓN)'}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                  {u.traceReqId} · {u.traceAltId} · {u.traceFindingId}
                </span>
              </div>

              <h4 className="text-sm font-semibold">{u.title}</h4>
              <p className="text-[var(--text-secondary)]">
                <strong>Precondiciones y datos sintéticos:</strong> {u.preconditions}
              </p>
              <ol className="list-decimal pl-5 space-y-0.5 text-[var(--text-secondary)]">
                {u.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
              <p>
                <strong>Resultado esperado:</strong> {u.expectedResult}
              </p>

              <div className="no-print pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setExecutedIds((p) => ({ ...p, [u.code]: !p[u.code] }))}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  {isExec ? 'Marcar como pendiente de ejecución' : 'Registrar ejecución local como PASS'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
