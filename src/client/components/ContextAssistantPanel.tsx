import React from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  ShieldAlert
} from 'lucide-react';
import type { CaseDetailResponse } from '../../shared/types.js';

interface Props {
  detail: CaseDetailResponse;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onJumpToTab: (tab: 'discovery' | 'decision' | 'spec' | 'uat' | 'presentation') => void;
}

export const ContextAssistantPanel: React.FC<Props> = ({
  detail,
  collapsed,
  onToggleCollapse,
  onJumpToTab
}) => {
  const answeredIds = new Set(detail.answers.map((a) => a.questionId));
  const nextQuestion = detail.questions.find((q) => !answeredIds.has(q.id));
  const recommendedAlt = detail.alternatives.find((a) => a.isRecommended);
  const contradictions = detail.findings.filter((f) => f.kind === 'contradiction');

  if (collapsed) {
    return (
      <div className="no-print hidden xl:flex flex-col items-center py-3 px-1.5 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Mostrar asistente contextual"
          className="p-2 rounded-lg hover:bg-[var(--bg-subtle)] text-cyan-600 cursor-pointer"
        >
          <Lightbulb className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Asistente contextual de Discovery"
      className="no-print w-full xl:w-80 shrink-0 border-t xl:border-t-0 xl:border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4 overflow-y-auto"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4" />
          Asistente Contextual
        </h3>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Ocultar asistente contextual"
          className="hidden xl:inline-flex p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* ¿Qué debería hacer ahora? */}
      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] space-y-2">
        <span className="text-[11px] font-bold text-blue-700 dark:text-cyan-300 uppercase">
          Próxima mejor acción
        </span>
        {contradictions.length > 0 ? (
          <p className="text-xs">
            Resolver <strong>{contradictions.length} contradicción(es) crítica(s)</strong> en
            entrevista antes de aprobar.
          </p>
        ) : nextQuestion ? (
          <>
            <p className="text-xs font-medium">{nextQuestion.text}</p>
            <p className="text-[11px] text-[var(--text-secondary)]">{nextQuestion.rationale}</p>
            <button
              type="button"
              onClick={() => onJumpToTab('discovery')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Responder en entrevista →
            </button>
          </>
        ) : detail.readiness.canApprove && detail.caseRecord.status !== 'approved' ? (
          <>
            <p className="text-xs">
              Readiness listo ({detail.readiness.score}%). Podés revisar y aprobar para desbloquear
              Especificación y UAT.
            </p>
            <button
              type="button"
              onClick={() => onJumpToTab('spec')}
              className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
            >
              Ir a Revisión y Aprobación →
            </button>
          </>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">
            Entrevista completa. Podés revisar Decision Studio, Especificación o UAT.
          </p>
        )}
      </div>

      {/* Información faltante */}
      {detail.readiness.missingItems.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-xs font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
            <HelpCircle className="w-3.5 h-3.5" />
            Información pendiente ({detail.readiness.missingItems.length})
          </h4>
          <ul className="space-y-1 text-[11px] text-[var(--text-secondary)] list-disc pl-4">
            {detail.readiness.missingItems.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Riesgos / Contradicciones */}
      {detail.readiness.criticalBlockers.length > 0 && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1">
          <h4 className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            Bloqueos activos
          </h4>
          <ul className="text-[11px] text-rose-700 dark:text-rose-200 list-disc pl-4 space-y-0.5">
            {detail.readiness.criticalBlockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Por qué recomienda esta alternativa */}
      {recommendedAlt && (
        <div className="space-y-1">
          <h4 className="text-xs font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-blue-600" />
            Por qué se sugiere {recommendedAlt.code}
          </h4>
          <p className="text-[11px] text-[var(--text-secondary)]">{recommendedAlt.rationale}</p>
        </div>
      )}

      {/* Evidencia SAP relacionada */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
        <h4 className="text-xs font-semibold flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-cyan-600" />
          Conocimiento SAP relacionado
        </h4>
        {detail.matchedKnowledge.map((k) => (
          <div key={k.id} className="p-2.5 rounded-lg bg-[var(--bg-subtle)] text-[11px] space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-blue-600">{k.code}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                  k.verificationStatus === 'verified'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {k.verificationStatus.toUpperCase()}
              </span>
            </div>
            <p className="font-medium leading-snug">{k.title}</p>
          </div>
        ))}
      </div>
    </aside>
  );
};
