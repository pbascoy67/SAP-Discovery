import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Lock,
  PlugZap,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Unlock
} from 'lucide-react';
import type {
  AIProviderStatus,
  AnswerType,
  CaseDetailResponse,
  CaseRecord,
  FdeIntegrationAdapterStatus,
  InterviewQuestion,
  SapContext,
  SapModule
} from '../shared/types.js';
import { api } from './api.js';
import { CaseWorkspaceSidebar } from './components/CaseWorkspaceSidebar.tsx';
import { IntegrationsModal } from './components/IntegrationsModal.tsx';
import { KnowledgeModal } from './components/KnowledgeModal.tsx';
import { NewCaseModal } from './components/NewCaseModal.tsx';

const STEPS = [
  { num: 1, title: 'Necesidad XY', sub: 'Objetivo y evidencias' },
  { num: 2, title: 'Entrevista', sub: 'Preguntas y hallazgos' },
  { num: 3, title: 'Contexto SAP', sub: 'Release y desconocidos' },
  { num: 4, title: 'Fit-to-Standard', sub: 'Catálogo y fuentes' },
  { num: 5, title: 'Alternativas', sub: 'Comparador e impacto' },
  { num: 6, title: 'Validar y UAT', sub: 'Readiness y aprobación' }
] as const;

export default function App() {
  const [aiStatus, setAiStatus] = useState<AIProviderStatus | null>(null);
  const [integrations, setIntegrations] = useState<FdeIntegrationAdapterStatus[]>([]);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetailResponse | null>(null);
  const [activeStep, setActiveStep] = useState<number>(1);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [newCaseOpen, setNewCaseOpen] = useState(false);
  const [kbOpen, setKbOpen] = useState(false);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);

  // Estados de edición locales
  const [titleDraft, setTitleDraft] = useState('');
  const [reqDraft, setReqDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState('');
  const [xDraft, setXDraft] = useState('');
  const [ctxDraft, setCtxDraft] = useState<SapContext | null>(null);
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [clarifications, setClarifications] = useState<Record<string, string>>({});
  const [exceptionJust, setExceptionJust] = useState('');
  const [reviewerName, setReviewerName] = useState('Consultor Revisor Senior');
  const [reviewComments, setReviewComments] = useState('');
  const [aiResult, setAiResult] = useState<{
    usedMode: string;
    providerName: string;
    fallbackTriggered: boolean;
    fallbackReason: string | null;
    enrichment: { suggestedQuestions: string[]; executiveSummary: string; additionalRisks: string[] };
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const loadCases = useCallback(async () => {
    setLoadingList(true);
    try {
      const [statusRes, casesRes] = await Promise.all([
        api.getStatus(),
        api.listCases({ search, status: statusFilter, module: moduleFilter, includeArchived })
      ]);
      setAiStatus(statusRes.ai);
      setIntegrations(statusRes.integrations);
      setCases(casesRes.cases);
      if (!selectedId && casesRes.cases.length > 0) {
        setSelectedId(casesRes.cases[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando workspace');
    } finally {
      setLoadingList(false);
    }
  }, [search, statusFilter, moduleFilter, includeArchived, selectedId]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  const loadDetail = useCallback(async (id: string) => {
    setLoadingDetail(true);
    setErrorMsg(null);
    try {
      const data = await api.getCaseDetail(id);
      setDetail(data);
      setTitleDraft(data.caseRecord.title);
      setReqDraft(data.caseRecord.requirementRaw);
      setGoalDraft(data.caseRecord.businessGoal);
      setXDraft(data.caseRecord.xyAnalysis.xProblem);
      setCtxDraft(data.caseRecord.context);
      setConfirmArchive(false);
      const zAlt = data.alternatives.find((a) => a.category === 'extension_z');
      setExceptionJust(zAlt?.exceptionJustification || '');
      setAiResult(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando caso');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  const refreshAll = async (nextDetail?: CaseDetailResponse) => {
    if (nextDetail) {
      setDetail(nextDetail);
      setTitleDraft(nextDetail.caseRecord.title);
      setReqDraft(nextDetail.caseRecord.requirementRaw);
      setGoalDraft(nextDetail.caseRecord.businessGoal);
      setXDraft(nextDetail.caseRecord.xyAnalysis.xProblem);
      setCtxDraft(nextDetail.caseRecord.context);
    }
    const casesRes = await api.listCases({
      search,
      status: statusFilter,
      module: moduleFilter,
      includeArchived
    });
    setCases(casesRes.cases);
  };

  const handleSaveStep1 = async () => {
    if (!detail) return;
    try {
      const updated = await api.updateCase(detail.caseRecord.id, {
        title: titleDraft,
        requirementRaw: reqDraft,
        businessGoal: goalDraft,
        xyAnalysis: { xProblem: xDraft }
      });
      await refreshAll(updated);
      showToast('Datos del caso y análisis XY actualizados.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando análisis XY');
    }
  };

  const handleAnswer = async (
    q: InterviewQuestion,
    answerType: AnswerType,
    answerValue: string
  ) => {
    if (!detail) return;
    try {
      const updated = await api.saveAnswer(detail.caseRecord.id, {
        questionId: q.id,
        questionText: q.text,
        layer: q.layer,
        answerType,
        answerValue,
        clarification: clarifications[q.id] || '',
        isFact: answerType === 'option' || answerType === 'custom'
      });
      await refreshAll(updated);
      showToast(`Respuesta ${q.id} guardada y análisis recalculado.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando respuesta');
    }
  };

  const handleSaveContext = async () => {
    if (!detail || !ctxDraft) return;
    try {
      const updated = await api.updateCase(detail.caseRecord.id, { context: ctxDraft });
      await refreshAll(updated);
      showToast('Contexto SAP actualizado.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando contexto');
    }
  };

  const handleSelectAlt = async (altCode: string, category: string) => {
    if (!detail) return;
    try {
      const updated = await api.selectAlternative(
        detail.caseRecord.id,
        altCode,
        category === 'extension_z' ? exceptionJust : ''
      );
      await refreshAll(updated);
      showToast(`Alternativa ${altCode} seleccionada como recomendada.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error seleccionando alternativa');
    }
  };

  const handleReview = async (decision: 'approved' | 'rejected' | 'changes_requested') => {
    if (!detail) return;
    setErrorMsg(null);
    try {
      const updated = await api.submitReview(detail.caseRecord.id, {
        reviewerName,
        decision,
        comments: reviewComments || `Decisión registrada: ${decision}`
      });
      await refreshAll(updated);
      setReviewComments('');
      showToast(
        decision === 'approved'
          ? 'Caso aprobado. Especificación Funcional y UAT desbloqueados.'
          : 'Revisión registrada en auditoría.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error en revisión');
    }
  };

  const handleArchive = async () => {
    if (!detail) return;
    await api.archiveCase(detail.caseRecord.id);
    setConfirmArchive(false);
    await refreshAll();
    const updated = await api.getCaseDetail(detail.caseRecord.id);
    if (updated) setDetail(updated);
    showToast(`Caso ${detail.caseRecord.code} archivado.`);
  };

  const handleReopen = async () => {
    if (!detail) return;
    await api.reopenCase(detail.caseRecord.id);
    await refreshAll();
    const updated = await api.getCaseDetail(detail.caseRecord.id);
    if (updated) setDetail(updated);
    showToast(`Caso ${detail.caseRecord.code} reabierto.`);
  };

  const handleRestoreDemo = async () => {
    const res = await api.restoreDemo();
    await loadCases();
    showToast(res.message);
  };

  const handleAiEnrich = async () => {
    if (!detail) return;
    try {
      const outcome = await api.enrichWithAi(detail.caseRecord.id);
      setAiResult(outcome);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error en adaptador IA');
    }
  };

  const answerMap = new Map(detail?.answers.map((a) => [a.questionId, a]) || []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Header Global */}
      <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              FDE
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">
                FDE SAP Discovery Intelligence 1.0
              </h1>
              <p className="text-xs text-slate-500">
                Triaje Funcional · Motor XY · Fit-to-Standard · Especificación y UAT
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="ai-mode-badge"
              className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
                aiStatus?.mode === 'live'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {aiStatus?.mode === 'live'
                ? `IA LIVE: ${aiStatus.providerName}`
                : 'MODO DEMO (Motor Determinístico sin credenciales)'}
            </span>

            <button
              type="button"
              onClick={() => setKbOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
              Catálogo Fit-to-Standard
            </button>

            <button
              type="button"
              onClick={() => setIntegrationsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
            >
              <PlugZap className="w-3.5 h-3.5 text-slate-600" />
              Integraciones FDE
            </button>

            <a
              href="/api/backup"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              Backup JSON
            </a>

            <button
              type="button"
              onClick={handleRestoreDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar Demo
            </button>
          </div>
        </div>
      </header>

      {/* Notificaciones */}
      <div className="max-w-7xl w-full mx-auto px-4 pt-3 space-y-2 no-print">
        {toastMsg && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}
      </div>

      {/* Contenido Principal */}
      <main className="max-w-7xl w-full mx-auto px-4 py-4 flex flex-col lg:flex-row gap-5 flex-1">
        <CaseWorkspaceSidebar
          cases={cases}
          selectedId={selectedId}
          search={search}
          statusFilter={statusFilter}
          moduleFilter={moduleFilter}
          includeArchived={includeArchived}
          onSearchChange={setSearch}
          onStatusFilterChange={setStatusFilter}
          onModuleFilterChange={setModuleFilter}
          onIncludeArchivedChange={setIncludeArchived}
          onSelectCase={(id) => {
            setSelectedId(id);
            setActiveStep(1);
          }}
          onOpenNewCase={() => setNewCaseOpen(true)}
        />

        <section className="flex-1 min-w-0 space-y-4">
          {loadingList || loadingDetail ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Cargando caso de Discovery...
            </div>
          ) : !detail ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Seleccioná un caso de la lista o creá uno nuevo para comenzar el triaje SAP.
              </p>
              <button
                type="button"
                onClick={() => setNewCaseOpen(true)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 cursor-pointer"
              >
                + Crear primer caso
              </button>
            </div>
          ) : (
            <>
              {/* Encabezado del Caso */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                        {detail.caseRecord.code}
                      </span>
                      {detail.caseRecord.isDemo && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                          CASO DEMO SINTÉTICO
                        </span>
                      )}
                      <span
                        data-testid="case-status-badge"
                        className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                          detail.caseRecord.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : detail.caseRecord.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        Estado: {detail.caseRecord.status.toUpperCase()}
                      </span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        Readiness: {detail.readiness.score}%
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">{detail.caseRecord.title}</h2>
                    <p className="text-xs text-slate-600 mt-1">
                      “{detail.caseRecord.requirementRaw}”
                    </p>
                  </div>

                  <div className="no-print flex items-center gap-2">
                    {detail.caseRecord.status === 'archived' ? (
                      <button
                        type="button"
                        onClick={handleReopen}
                        data-testid="reopen-case-btn"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Reabrir caso
                      </button>
                    ) : confirmArchive ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleArchive}
                          data-testid="confirm-archive-btn"
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                        >
                          Confirmar archivo
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmArchive(false)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmArchive(true)}
                        data-testid="archive-case-btn"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Archivar
                      </button>
                    )}
                  </div>
                </div>

                {/* Stepper de 6 Pasos */}
                <nav
                  aria-label="Flujo de Discovery en 6 pasos"
                  className="no-print mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
                >
                  {STEPS.map((st) => {
                    const active = activeStep === st.num;
                    return (
                      <button
                        key={st.num}
                        type="button"
                        onClick={() => setActiveStep(st.num)}
                        data-testid={`step-tab-${st.num}`}
                        className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/20'
                            : 'border-slate-200 bg-slate-50 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span
                            className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                              active ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {st.num}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {st.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">{st.sub}</p>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* PASO 1: ENTENDER LA NECESIDAD (ANÁLISIS XY) */}
              {activeStep === 1 && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Paso 1 · Entender la necesidad y separación XY
                    </h3>
                    <button
                      type="button"
                      onClick={handleAiEnrich}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Síntesis IA / Determinística
                    </button>
                  </div>

                  {detail.caseRecord.xyAnalysis.isVague && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900"
                    >
                      <strong>Advertencia de entrada vaga:</strong>{' '}
                      {detail.caseRecord.xyAnalysis.validationWarnings.join(' ')}
                    </div>
                  )}

                  {aiResult && (
                    <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <strong className="text-indigo-900">
                          Resultado del Adaptador IA ({aiResult.providerName})
                        </strong>
                        <span className="px-2 py-0.5 rounded bg-white border border-indigo-200 font-mono text-[11px]">
                          Modo: {aiResult.usedMode.toUpperCase()}
                        </span>
                      </div>
                      {aiResult.fallbackTriggered && (
                        <p className="text-xs text-amber-800">
                          Fallback visible activado: {aiResult.fallbackReason}
                        </p>
                      )}
                      <p className="text-xs text-slate-800">{aiResult.enrichment.executiveSummary}</p>
                      <ul className="list-disc pl-5 text-xs text-slate-700 space-y-0.5">
                        {aiResult.enrichment.suggestedQuestions.map((sq, i) => (
                          <li key={i}>{sq}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                      <label htmlFor="xy-x-input" className="block text-xs font-bold text-emerald-900">
                        X · Problema de negocio real (por confirmar / validado)
                      </label>
                      <textarea
                        id="xy-x-input"
                        rows={3}
                        value={xDraft}
                        onChange={(e) => setXDraft(e.target.value)}
                        className="w-full p-2.5 text-xs border border-emerald-200 rounded-lg bg-white"
                      />
                    </div>

                    <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-2">
                      <span className="block text-xs font-bold text-blue-900">
                        Y · Solución propuesta por el solicitante (no asumir como única vía)
                      </span>
                      <p className="text-xs text-slate-800 bg-white p-2.5 rounded-lg border border-blue-100">
                        {detail.caseRecord.xyAnalysis.yProposedSolution}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="case-title-input" className="block text-xs font-semibold text-slate-700 mb-1">
                        Título del caso
                      </label>
                      <input
                        id="case-title-input"
                        type="text"
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="goal-input" className="block text-xs font-semibold text-slate-700 mb-1">
                        Objetivo de negocio medible
                      </label>
                      <input
                        id="goal-input"
                        type="text"
                        value={goalDraft}
                        onChange={(e) => setGoalDraft(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="req-raw-input" className="block text-xs font-semibold text-slate-700 mb-1">
                      Requerimiento original (editarlo recalcula XY e invalida aprobaciones previas)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <textarea
                        id="req-raw-input"
                        rows={2}
                        value={reqDraft}
                        onChange={(e) => setReqDraft(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={handleSaveStep1}
                        data-testid="save-step1-btn"
                        className="px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer self-start"
                      >
                        Guardar cambios
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <h4 className="text-xs font-bold text-slate-800 mb-1.5">Evidencias (Hechos)</h4>
                      <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1">
                        {detail.caseRecord.xyAnalysis.evidence.length === 0 ? (
                          <li className="text-slate-400">Sin evidencias confirmadas aún.</li>
                        ) : (
                          detail.caseRecord.xyAnalysis.evidence.map((e, i) => <li key={i}>{e}</li>)
                        )}
                      </ul>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50/50 border border-amber-200">
                      <h4 className="text-xs font-bold text-amber-900 mb-1.5">Hipótesis (No hechos)</h4>
                      <ul className="list-disc pl-4 text-xs text-amber-900 space-y-1">
                        {detail.caseRecord.xyAnalysis.hypotheses.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <h4 className="text-xs font-bold text-slate-800 mb-1.5">Preguntas pendientes</h4>
                      <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1">
                        {detail.caseRecord.xyAnalysis.openQuestions.map((oq, i) => (
                          <li key={i}>{oq}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* PASO 2: ENTREVISTA ADAPTATIVA Y HALLAZGOS */}
              {activeStep === 2 && (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Paso 2 · Entrevista adaptativa (por capas)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Respondé o editá cualquier pregunta. Podés marcar “No sé” o “No aplica”; el
                        motor recalcula contradicciones, supuestos y readiness automáticamente.
                      </p>
                    </div>

                    <div className="space-y-4">
                      {detail.questions.map((q) => {
                        const saved = answerMap.get(q.id);
                        return (
                          <div
                            key={q.id}
                            data-testid={`question-card-${q.id}`}
                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                {q.id} · {q.layerLabel}
                              </span>
                              {saved && (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Respondida: {saved.answerValue}
                                </span>
                              )}
                            </div>

                            <div>
                              <h4 className="text-sm font-semibold text-slate-900">{q.text}</h4>
                              <p className="text-xs text-slate-500 mt-0.5">{q.rationale}</p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {q.options.map((opt) => {
                                const isSelected = saved?.answerValue === opt.label;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleAnswer(q, 'option', opt.label)}
                                    className={`text-left p-3 rounded-lg border transition cursor-pointer ${
                                      isSelected
                                        ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600/20'
                                        : 'border-slate-200 bg-white hover:border-slate-300'
                                    }`}
                                  >
                                    <p className="text-xs font-semibold text-slate-900">{opt.label}</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">{opt.description}</p>
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <input
                                type="text"
                                placeholder="Otro (especificar respuesta o aclaración)..."
                                value={customInputs[q.id] ?? ''}
                                onChange={(e) =>
                                  setCustomInputs((p) => ({ ...p, [q.id]: e.target.value }))
                                }
                                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                              />
                              <input
                                type="text"
                                placeholder="Nota/aclaración opcional"
                                value={clarifications[q.id] ?? saved?.clarification ?? ''}
                                onChange={(e) =>
                                  setClarifications((p) => ({ ...p, [q.id]: e.target.value }))
                                }
                                className="w-48 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const val = (customInputs[q.id] || '').trim();
                                  if (val) handleAnswer(q, 'custom', val);
                                }}
                                className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-900 cursor-pointer"
                              >
                                Guardar otro
                              </button>
                              {q.allowUnknown && (
                                <button
                                  type="button"
                                  onClick={() => handleAnswer(q, 'unknown', 'No sé')}
                                  className="px-3 py-1.5 text-xs font-medium bg-amber-100 text-amber-900 rounded-lg hover:bg-amber-200 cursor-pointer"
                                >
                                  No sé
                                </button>
                              )}
                              {q.allowNotApplicable && (
                                <button
                                  type="button"
                                  onClick={() => handleAnswer(q, 'not_applicable', 'No aplica')}
                                  className="px-3 py-1.5 text-xs font-medium bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 cursor-pointer"
                                >
                                  No aplica
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Hallazgos, Contradicciones y Supuestos */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Hallazgos, Contradicciones y Supuestos Detectados ({detail.findings.length})
                    </h3>
                    <div className="space-y-2">
                      {detail.findings.map((f) => (
                        <div
                          key={f.id}
                          data-testid={`finding-${f.code}`}
                          className={`p-3 rounded-lg border text-xs ${
                            f.kind === 'contradiction'
                              ? 'bg-rose-50 border-rose-300 text-rose-900'
                              : f.kind === 'assumption' || f.kind === 'risk'
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-mono font-bold">
                              {f.code} · {f.kind.toUpperCase()}
                            </span>
                            <span className="text-[11px] font-semibold">
                              Severidad: {f.severity.toUpperCase()} · Ref: {f.sourceRef}
                            </span>
                          </div>
                          <p className="font-semibold">{f.title}</p>
                          <p className="mt-0.5">{f.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* PASO 3: CONTEXTO SAP Y DESCONOCIDOS */}
              {activeStep === 3 && ctxDraft && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Paso 3 · Contexto SAP y desconocidos explícitos
                  </h3>

                  {detail.caseRecord.context.unknowns.length > 0 && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      <strong>Desconocidos abiertos explícitos:</strong>
                      <ul className="list-disc pl-5 mt-1">
                        {detail.caseRecord.context.unknowns.map((u, i) => (
                          <li key={i}>{u}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ctx-mod" className="block text-xs font-semibold text-slate-700 mb-1">
                        Módulo SAP
                      </label>
                      <select
                        id="ctx-mod"
                        value={ctxDraft.module}
                        onChange={(e) =>
                          setCtxDraft({ ...ctxDraft, module: e.target.value as SapModule })
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="SAP_HCM_PT">SAP HCM Tiempos (PT)</option>
                        <option value="SAP_HCM_PY">SAP HCM Nómina (PY)</option>
                        <option value="SF_EC">SuccessFactors Employee Central (EC)</option>
                        <option value="SF_ECP">SuccessFactors EC Payroll (ECP)</option>
                        <option value="SF_TIME_OFF">SuccessFactors Time Off</option>
                        <option value="SF_TIME_TRACKING">SuccessFactors Time Tracking</option>
                        <option value="SAP_OTHER">Otro módulo SAP</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ctx-prod" className="block text-xs font-semibold text-slate-700 mb-1">
                        Producto
                      </label>
                      <input
                        id="ctx-prod"
                        type="text"
                        value={ctxDraft.product}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, product: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="ctx-rel" className="block text-xs font-semibold text-slate-700 mb-1">
                        Release / Support Package
                      </label>
                      <input
                        id="ctx-rel"
                        type="text"
                        value={ctxDraft.release}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, release: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="ctx-country" className="block text-xs font-semibold text-slate-700 mb-1">
                        País / Localización
                      </label>
                      <input
                        id="ctx-country"
                        type="text"
                        value={ctxDraft.country}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, country: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="ctx-proc" className="block text-xs font-semibold text-slate-700 mb-1">
                        Proceso
                      </label>
                      <input
                        id="ctx-proc"
                        type="text"
                        value={ctxDraft.process}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, process: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="ctx-scope" className="block text-xs font-semibold text-slate-700 mb-1">
                        Alcance organizativo
                      </label>
                      <input
                        id="ctx-scope"
                        type="text"
                        value={ctxDraft.scope}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, scope: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="ctx-cfg" className="block text-xs font-semibold text-slate-700 mb-1">
                        Configuración conocida (esquemas, infotipos, tablas IMG)
                      </label>
                      <input
                        id="ctx-cfg"
                        type="text"
                        value={ctxDraft.knownConfig}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, knownConfig: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="ctx-stk" className="block text-xs font-semibold text-slate-700 mb-1">
                        Stakeholders
                      </label>
                      <input
                        id="ctx-stk"
                        type="text"
                        value={ctxDraft.stakeholders}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, stakeholders: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="ctx-cst" className="block text-xs font-semibold text-slate-700 mb-1">
                        Restricciones legales / operativas
                      </label>
                      <input
                        id="ctx-cst"
                        type="text"
                        value={ctxDraft.constraints}
                        onChange={(e) => setCtxDraft({ ...ctxDraft, constraints: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveContext}
                    className="px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                  >
                    Guardar Contexto SAP
                  </button>
                </div>
              )}

              {/* PASO 4: FIT-TO-STANDARD */}
              {activeStep === 4 && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Paso 4 · Evaluación Fit-to-Standard y Evidencias
                      </h3>
                      <p className="text-xs text-slate-500">
                        Priorizar configuración estándar antes de desarrollo Z. Sin evidencia de
                        release no se asume disponibilidad.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setKbOpen(true)}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Explorar catálogo completo
                    </button>
                  </div>

                  <div className="space-y-3">
                    {detail.matchedKnowledge.map((k) => (
                      <div key={k.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-mono font-bold text-blue-700">
                            {k.code} · Versión {k.catalogVersion}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                              k.verificationStatus === 'verified'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {k.verificationStatus === 'verified'
                              ? 'VERIFICADO'
                              : k.verificationStatus === 'inferred'
                                ? 'INFERIDO'
                                : 'NO VERIFICADO'}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900">{k.title}</h4>
                        <p className="text-xs text-slate-700 mt-1">{k.standardCapability}</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {k.imgObjects.map((o) => (
                            <span
                              key={o}
                              className="text-[11px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200"
                            >
                              {o}
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-2">
                          Fuente: {k.sourceTitle} · Revisado: {k.reviewedAt}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PASO 5: ALTERNATIVAS E IMPACTO */}
              {activeStep === 5 && (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <h3 className="text-base font-bold text-slate-900">
                      Paso 5 · Comparador de Alternativas y Motor de Impacto
                    </h3>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {detail.alternatives.map((alt) => (
                        <div
                          key={alt.id}
                          data-testid={`alt-card-${alt.code}`}
                          className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                            alt.isRecommended
                              ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600/20'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-mono font-bold text-slate-700">
                                {alt.code}
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                {alt.category === 'standard_config'
                                  ? 'Estándar / IMG'
                                  : alt.category === 'process_redesign'
                                    ? 'Rediseño Operativo'
                                    : 'Ampliación / Z'}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900">{alt.title}</h4>
                            <p className="text-xs text-slate-600">{alt.summary}</p>
                            <div className="text-xs space-y-1 pt-1">
                              <p>
                                <strong>Impacto:</strong> {alt.impactLevel.toUpperCase()}
                              </p>
                              <p>
                                <strong>Esfuerzo:</strong> {alt.effortQualitative}
                              </p>
                              <p>
                                <strong>Riesgos:</strong> {alt.risks.join(' ')}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                <strong>Rationale:</strong> {alt.rationale}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-slate-100">
                            {alt.category === 'extension_z' && (
                              <input
                                type="text"
                                placeholder="Justificación de excepción Fit-to-Standard..."
                                value={exceptionJust}
                                onChange={(e) => setExceptionJust(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectAlt(alt.code, alt.category)}
                              className={`w-full py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                                alt.isRecommended
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                              }`}
                            >
                              {alt.isRecommended ? '✓ Alternativa Recomendada' : 'Seleccionar alternativa'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Motor de Impacto */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-600" />
                      Motor de Impacto Funcional, Nómina y EC–ECP
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <strong className="block mb-1">Impacto en Nómina (PY)</strong>
                        <p>{detail.impact.payrollImpact}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <strong className="block mb-1">Retroactividad (IT0003 / PT60)</strong>
                        <p>{detail.impact.retroactivityImpact}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <strong className="block mb-1">Integración EC–ECP</strong>
                        <p>{detail.impact.ecEcpIntegration}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <strong className="block mb-1">Revisiones Especializadas Requeridas</strong>
                        <ul className="list-disc pl-4">
                          {detail.impact.specialistReviewsRequired.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                      {detail.impact.normativeDisclaimer}
                    </p>
                  </div>
                </div>
              )}

              {/* PASO 6: READINESS, REVISIÓN HUMANA, DIAGNÓSTICO Y UAT */}
              {activeStep === 6 && (
                <div className="space-y-4">
                  {/* Readiness */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Paso 6 · Readiness Determinístico (v{detail.readiness.ruleVersion})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Los bloqueos críticos impiden la aprobación aunque el porcentaje sea alto.
                        </p>
                      </div>
                      <span
                        data-testid="readiness-badge"
                        className={`text-xs font-bold px-3 py-1 rounded-full border ${
                          detail.readiness.canApprove
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {detail.readiness.score}% ·{' '}
                        {detail.readiness.canApprove ? 'LISTO PARA REVISIÓN' : 'BLOQUEADO'}
                      </span>
                    </div>

                    {detail.readiness.criticalBlockers.length > 0 && (
                      <div
                        data-testid="critical-blockers"
                        className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-xs text-rose-900 space-y-1"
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

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {detail.readiness.criteria.map((c) => (
                        <div
                          key={c.id}
                          className={`p-3 rounded-lg border text-xs ${
                            c.passed
                              ? 'bg-emerald-50/40 border-emerald-200'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span>
                              {c.passed ? '✓' : '✗'} {c.label}
                            </span>
                            <span>{c.weight}%</span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1">{c.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Revisión Humana */}
                  <div className="no-print bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <h4 className="text-sm font-bold text-slate-900">
                      Revisión Humana y Registro Auditable
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="rev-name" className="block text-xs font-semibold text-slate-700 mb-1">
                          Nombre del revisor
                        </label>
                        <input
                          id="rev-name"
                          type="text"
                          value={reviewerName}
                          onChange={(e) => setReviewerName(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label htmlFor="rev-comments" className="block text-xs font-semibold text-slate-700 mb-1">
                          Comentarios de revisión / dictamen
                        </label>
                        <input
                          id="rev-comments"
                          type="text"
                          value={reviewComments}
                          onChange={(e) => setReviewComments(e.target.value)}
                          placeholder="Ej. Validado Fit-to-Standard con equipo PT/PY."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!detail.readiness.canApprove}
                        onClick={() => handleReview('approved')}
                        data-testid="approve-case-btn"
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                      >
                        Aprobar Diagnóstico y Desbloquear UAT
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview('changes_requested')}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 cursor-pointer"
                      >
                        Solicitar Cambios
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview('rejected')}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-100 text-rose-900 hover:bg-rose-200 cursor-pointer"
                      >
                        Rechazar
                      </button>
                    </div>

                    {detail.reviews.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <p className="text-xs font-semibold text-slate-700">Historial de revisiones:</p>
                        {detail.reviews.map((r) => (
                          <div
                            key={r.id}
                            className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap justify-between gap-2"
                          >
                            <span>
                              <strong>{r.decision.toUpperCase()}</strong> por {r.reviewerName} —{' '}
                              {r.comments}
                            </span>
                            {r.isInvalidated && (
                              <span className="text-rose-700 font-semibold">
                                INVALIDADA ({r.invalidationReason})
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {detail.auditEvents.length > 0 && (
                      <details className="pt-2 border-t border-slate-100">
                        <summary className="text-xs font-semibold text-slate-700 cursor-pointer">
                          Registro auditable de eventos ({detail.auditEvents.length})
                        </summary>
                        <ul className="mt-2 space-y-1 max-h-40 overflow-y-auto text-[11px] font-mono text-slate-600">
                          {detail.auditEvents.map((ev) => (
                            <li key={ev.id} className="p-1.5 bg-slate-50 rounded border border-slate-100">
                              [{ev.createdAt}] <strong>{ev.eventType}</strong> ({ev.actor})
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>

                  {/* Exportaciones y Diagnóstico */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600" />
                        Diagnóstico Exportable y Especificación / UAT
                      </h4>
                      <div className="no-print flex flex-wrap gap-2">
                        <a
                          href={`/api/cases/${detail.caseRecord.id}/export/markdown`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Markdown
                        </a>
                        <a
                          href={`/api/cases/${detail.caseRecord.id}/export/json`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          JSON
                        </a>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Imprimir
                        </button>
                      </div>
                    </div>

                    {!detail.specUnlocked ? (
                      <div
                        data-testid="spec-locked-banner"
                        className="p-4 rounded-xl bg-slate-100 border border-slate-300 text-xs text-slate-700 flex items-center gap-3"
                      >
                        <Lock className="w-5 h-5 text-slate-500 shrink-0" />
                        <div>
                          <p className="font-bold text-slate-900">
                            Especificación Funcional y Escenarios UAT bloqueados (Borrador no aprobado)
                          </p>
                          <p className="mt-0.5">
                            La generación y exportación CSV de UAT se desbloquean únicamente tras la
                            aprobación humana vigente sin bloqueos críticos.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div data-testid="spec-unlocked-panel" className="space-y-4">
                        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Unlock className="w-4 h-4 shrink-0" />
                            <span>
                              <strong>Especificación Funcional y UAT Aprobados</strong> — Aprobado por{' '}
                              {detail.functionalSpec?.approvedBy}
                            </span>
                          </div>
                          <a
                            href={`/api/cases/${detail.caseRecord.id}/export/uat.csv`}
                            data-testid="export-uat-csv"
                            className="no-print inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Exportar UAT CSV
                          </a>
                        </div>

                        <div className="space-y-2">
                          {detail.uatScenarios.map((u) => (
                            <div
                              key={u.id}
                              data-testid={`uat-row-${u.code}`}
                              className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                            >
                              <div className="flex flex-wrap justify-between gap-2 font-mono font-bold text-slate-800 mb-1">
                                <span>
                                  {u.code} ({u.scenarioType.toUpperCase()})
                                </span>
                                <span>
                                  Trazabilidad: {u.traceReqId} · {u.traceAltId} · {u.traceFindingId}
                                </span>
                              </div>
                              <p className="font-semibold text-slate-900">{u.title}</p>
                              <p className="text-slate-600 mt-0.5">
                                <strong>Precondiciones:</strong> {u.preconditions}
                              </p>
                              <p className="text-slate-700 mt-0.5">
                                <strong>Esperado:</strong> {u.expectedResult}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <NewCaseModal
        open={newCaseOpen}
        onClose={() => setNewCaseOpen(false)}
        onSubmit={async (payload) => {
          const created = await api.createCase(payload);
          await refreshAll(created);
          setSelectedId(created.caseRecord.id);
          setActiveStep(1);
          showToast(`Caso ${created.caseRecord.code} creado correctamente.`);
        }}
      />

      <KnowledgeModal open={kbOpen} onClose={() => setKbOpen(false)} />

      <IntegrationsModal
        open={integrationsOpen}
        integrations={integrations}
        onClose={() => setIntegrationsOpen(false)}
      />
    </div>
  );
}
