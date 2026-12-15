import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  Command,
  Cpu,
  Download,
  Moon,
  Presentation,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sun,
  Upload
} from 'lucide-react';
import type {
  AIProviderStatus,
  AnswerType,
  CaseDetailResponse,
  CaseRecord,
  InterviewQuestion,
  SapContext,
  SapModule
} from '../shared/types.js';
import { api } from './api.js';
import { CommandCenter } from './components/CommandCenter.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { ContextAssistantPanel } from './components/ContextAssistantPanel.tsx';
import { DecisionStudio } from './components/DecisionStudio.tsx';
import { IntegrationsModal } from './components/IntegrationsModal.tsx';
import { KnowledgeModal } from './components/KnowledgeModal.tsx';
import { NavSidebar } from './components/NavSidebar.tsx';
import { NewCaseModal } from './components/NewCaseModal.tsx';
import { SpecificationStudio } from './components/SpecificationStudio.tsx';
import { UatIntelligencePanel } from './components/UatIntelligencePanel.tsx';

type StudioTab = 'discovery' | 'decision' | 'spec' | 'uat' | 'presentation';

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [assistantCollapsed, setAssistantCollapsed] = useState(false);

  const [aiStatus, setAiStatus] = useState<AIProviderStatus | null>(null);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetailResponse | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>('discovery');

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
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Drafts de edición
  const [titleDraft, setTitleDraft] = useState('');
  const [reqDraft, setReqDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState('');
  const [xDraft, setXDraft] = useState('');
  const [ctxDraft, setCtxDraft] = useState<SapContext | null>(null);
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [clarifications, setClarifications] = useState<Record<string, string>>({});
  const [aiResult, setAiResult] = useState<{
    usedMode: string;
    providerName: string;
    fallbackTriggered: boolean;
    fallbackReason: string | null;
    enrichment: { suggestedQuestions: string[]; executiveSummary: string; additionalRisks: string[] };
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((p) => !p);
      }
      if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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
      setCases(casesRes.cases);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando workspace');
    } finally {
      setLoadingList(false);
    }
  }, [search, statusFilter, moduleFilter, includeArchived]);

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
    } else {
      setDetail(null);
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

  const handleQuickCreate = async (reqText: string, module: SapModule) => {
    const productMap: Record<SapModule, string> = {
      SAP_HCM_PY: 'SAP S/4HANA HCM (H4S4)',
      SAP_HCM_PT: 'SAP S/4HANA HCM (H4S4)',
      SF_TIME_TRACKING: 'SAP SuccessFactors Time Tracking',
      SF_TIME_OFF: 'SAP SuccessFactors Time Off',
      SF_ECP: 'SuccessFactors EC + Employee Central Payroll',
      SF_EC: 'SAP SuccessFactors Employee Central',
      SAP_FI: 'SAP S/4HANA Finance (FI)',
      SAP_CO: 'SAP S/4HANA Controlling (CO)',
      SAP_MM: 'SAP S/4HANA Materials Management (MM)',
      SAP_SD: 'SAP S/4HANA Sales & Distribution (SD)',
      SAP_OTHER: 'SAP S/4HANA'
    };
    const created = await api.createCase({
      title: reqText.slice(0, 72),
      requirementRaw: reqText,
      businessGoal: '',
      context: {
        module,
        product: productMap[module],
        release: 'No sé',
        country: 'Argentina (AR)',
        process: '',
        knownConfig: '',
        scope: '',
        stakeholders: '',
        constraints: '',
        unknowns: []
      }
    });
    let finalDetail = created;
    if (aiStatus?.mode === 'live') {
      const aiRun = await api.runAiDiscovery(created.caseRecord.id).catch(() => null);
      if (aiRun?.detail) finalDetail = aiRun.detail;
    }
    await refreshAll(finalDetail);
    setSelectedId(finalDetail.caseRecord.id);
    setStudioTab('discovery');
    showToast(`Discovery ${finalDetail.caseRecord.code} iniciado.`);
  };

  const handleSaveXy = async () => {
    if (!detail) return;
    try {
      const updated = await api.updateCase(detail.caseRecord.id, {
        title: titleDraft,
        requirementRaw: reqDraft,
        businessGoal: goalDraft,
        xyAnalysis: { xProblem: xDraft }
      });
      await refreshAll(updated);
      showToast('Requerimiento y análisis XY actualizados.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando análisis XY');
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

  const handleAnswer = async (q: InterviewQuestion, answerType: AnswerType, answerValue: string) => {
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
      showToast(`Respuesta ${q.id} incorporada al diagnóstico.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando respuesta');
    }
  };

  const handleSelectAlt = async (altCode: string, exceptionJustification?: string) => {
    if (!detail) return;
    try {
      const updated = await api.selectAlternative(
        detail.caseRecord.id,
        altCode,
        exceptionJustification
      );
      await refreshAll(updated);
      showToast(`Alternativa ${altCode} seleccionada.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error seleccionando alternativa');
    }
  };

  const handleSubmitReview = async (payload: {
    reviewerName: string;
    decision: 'approved' | 'rejected' | 'changes_requested';
    comments: string;
  }) => {
    if (!detail) return;
    setErrorMsg(null);
    try {
      const updated = await api.submitReview(detail.caseRecord.id, payload);
      await refreshAll(updated);
      showToast(
        payload.decision === 'approved'
          ? 'Caso aprobado. Specification Studio y UAT Intelligence desbloqueados.'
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

  const [aiRunning, setAiRunning] = useState(false);

  const handleRunAiDiscovery = async () => {
    if (!detail) return;
    setAiRunning(true);
    try {
      const res = await api.runAiDiscovery(detail.caseRecord.id);
      await refreshAll(res.detail);
      const st = await api.getAiConfig();
      setAiStatus(st.status);
      if (res.usedLiveAI) {
        showToast(`Discovery IA ejecutado (${res.stepsExecuted.join(', ')}).`);
      } else {
        showToast(
          res.fallbackReason
            ? `Fallback determinístico activado: ${res.fallbackReason}`
            : 'Motor determinístico DEMO activo (sin IA LIVE verificada).'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error ejecutando Discovery IA');
    } finally {
      setAiRunning(false);
    }
  };

  const handleAiEnrich = async () => {
    await handleRunAiDiscovery();
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const res = await api.restoreBackup(parsed);
      await refreshAll();
      showToast(res.message || 'Backup restaurado correctamente.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Archivo de backup JSON inválido.');
    }
  };

  const answerMap = new Map(detail?.answers.map((a) => [a.questionId, a]) || []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Área 1: Navegación Azul Marino Profundo */}
      <NavSidebar
        cases={cases}
        selectedId={selectedId}
        collapsed={navCollapsed}
        search={search}
        statusFilter={statusFilter}
        moduleFilter={moduleFilter}
        includeArchived={includeArchived}
        onToggleCollapse={() => setNavCollapsed((c) => !c)}
        onGoCommandCenter={() => setSelectedId(null)}
        onSearchChange={setSearch}
        onStatusFilterChange={setStatusFilter}
        onModuleFilterChange={setModuleFilter}
        onIncludeArchivedChange={setIncludeArchived}
        onSelectCase={(id) => {
          setSelectedId(id);
          setStudioTab('discovery');
        }}
        onOpenNewCase={() => setNewCaseOpen(true)}
      />

      {/* Contenedor Principal + Asistente */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar Ejecutiva */}
        <header className="no-print bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-sm font-bold truncate">
              FDE SAP Discovery Intelligence 2.0
            </h1>
            <span
              data-testid="ai-mode-badge"
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
                aiStatus?.mode === 'live'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  : aiStatus?.mode === 'fallback'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
              }`}
            >
              {aiStatus?.mode === 'live'
                ? `MODO LIVE · ${aiStatus.providerName} (${aiStatus.model})`
                : aiStatus?.mode === 'fallback'
                  ? 'MODO FALLBACK · Reglas Determinísticas'
                  : 'MODO DEMO · Motor Determinístico'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Command className="w-3.5 h-3.5 text-cyan-600" />
              <span className="hidden sm:inline">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={() => setKbOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Catálogo SAP</span>
            </button>
            <button
              type="button"
              onClick={() => setIntegrationsOpen(true)}
              data-testid="open-ai-config-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5 text-cyan-600" />
              <span className="hidden sm:inline">Configuración IA</span>
            </button>
            <a
              href="/api/backup"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Backup</span>
            </a>
            <label
              data-testid="restore-backup-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden md:inline">Restaurar Backup</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreBackupFile}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleRestoreDemo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Restaurar Demo</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              data-testid="theme-toggle-btn"
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Alertas y Notificaciones */}
        {(toastMsg || errorMsg) && (
          <div className="no-print px-4 pt-3 space-y-2">
            {toastMsg && (
              <div
                role="status"
                className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{toastMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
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
        )}

        {/* Área Central + Asistente Contextual */}
        <div className="flex-1 flex flex-col xl:flex-row min-w-0">
          <main className="flex-1 min-w-0 overflow-y-auto">
            {loadingList && !detail ? (
              <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
                Cargando FDE SAP Discovery Intelligence...
              </div>
            ) : !selectedId ? (
              <CommandCenter
                cases={cases}
                onSelectCase={(id) => {
                  setSelectedId(id);
                  setStudioTab('discovery');
                }}
                onQuickCreate={handleQuickCreate}
                onOpenCommandPalette={() => setPaletteOpen(true)}
              />
            ) : loadingDetail || !detail ? (
              <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
                Cargando workspace del caso...
              </div>
            ) : (
              <div className="p-4 sm:p-6 space-y-5 max-w-5xl mx-auto">
                {/* Cabecera del Caso */}
                <div className={`${studioTab === 'spec' ? 'no-print ' : ''}p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#0A192F] text-cyan-300">
                          {detail.caseRecord.code}
                        </span>
                        {detail.caseRecord.isDemo && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            DEMO SINTÉTICO
                          </span>
                        )}
                        <span
                          data-testid="case-status-badge"
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            detail.caseRecord.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : detail.caseRecord.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-cyan-50 text-cyan-800 border-cyan-200'
                          }`}
                        >
                          Estado: {detail.caseRecord.status.toUpperCase()}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-subtle)]">
                          Readiness: {detail.readiness.score}%
                        </span>
                      </div>
                      <h2 className="text-lg font-bold">{detail.caseRecord.title}</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        “{detail.caseRecord.requirementRaw}”
                      </p>
                    </div>

                    <div className="no-print flex items-center gap-2">
                      {detail.caseRecord.status === 'archived' ? (
                        <button
                          type="button"
                          onClick={handleReopen}
                          data-testid="reopen-case-btn"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Reabrir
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
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmArchive(true)}
                          data-testid="archive-case-btn"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          Archivar
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Navegación por Studios */}
                  <nav
                    aria-label="Estudios del caso"
                    className="no-print flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]"
                  >
                    {(
                      [
                        ['discovery', '1. Discovery & XY'],
                        ['decision', '2. Decision Studio'],
                        ['spec', '3. Specification Studio'],
                        ['uat', '4. UAT Intelligence'],
                        ['presentation', '5. Presentación & Timeline']
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setStudioTab(id)}
                        data-testid={`studio-tab-${id}`}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          studioTab === id
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-[var(--bg-subtle)] hover:opacity-85'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </nav>
                </div>

                {/* STUDIO 1: DISCOVERY CONVERSACIONAL & RAZONAMIENTO XY */}
                {studioTab === 'discovery' && (
                  <div className="space-y-5">
                    {detail.caseRecord.xyAnalysis.isVague && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-xs text-amber-900 dark:text-amber-200"
                      >
                        <strong>Entrada vaga o insuficiente:</strong>{' '}
                        {detail.caseRecord.xyAnalysis.validationWarnings.join(' ')}
                      </div>
                    )}

                    {detail.caseRecord.xyAnalysis.isOutOfDomain && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2"
                      >
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>
                          <strong>Fuera de dominio SAP HCM / SuccessFactors:</strong> El
                          requerimiento no corresponde al alcance SAP HR/Nómina/Tiempos.
                        </span>
                      </div>
                    )}

                    {/* Razonamiento XY */}
                    <section className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold">
                          Razonamiento Funcional XY (Hechos vs Hipótesis)
                        </h3>
                        <button
                          type="button"
                          onClick={handleAiEnrich}
                          disabled={aiRunning}
                          data-testid="run-ai-discovery-btn"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {aiRunning ? 'Analizando con IA...' : 'Analizar con IA / Motor Híbrido'}
                        </button>
                      </div>

                      {aiResult && (
                        <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] text-xs space-y-1.5">
                          <div className="flex items-center justify-between font-semibold">
                            <span>{aiResult.providerName}</span>
                            <span className="font-mono text-[10px]">
                              MODO: {aiResult.usedMode.toUpperCase()}
                            </span>
                          </div>
                          {aiResult.fallbackTriggered && (
                            <p className="text-amber-700">Fallback: {aiResult.fallbackReason}</p>
                          )}
                          <p>{aiResult.enrichment.executiveSummary}</p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="case-title-input" className="block text-xs font-semibold mb-1">
                            Título del caso
                          </label>
                          <input
                            id="case-title-input"
                            type="text"
                            value={titleDraft}
                            onChange={(e) => setTitleDraft(e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                          />
                        </div>
                        <div>
                          <label htmlFor="goal-input" className="block text-xs font-semibold mb-1">
                            Objetivo de negocio medible
                          </label>
                          <input
                            id="goal-input"
                            type="text"
                            value={goalDraft}
                            onChange={(e) => setGoalDraft(e.target.value)}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="req-raw-input" className="block text-xs font-semibold mb-1">
                          Requerimiento original (Y: solución propuesta)
                        </label>
                        <textarea
                          id="req-raw-input"
                          rows={2}
                          value={reqDraft}
                          onChange={(e) => setReqDraft(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                        />
                      </div>

                      <div>
                        <label htmlFor="xy-x-input" className="block text-xs font-semibold mb-1">
                          Necesidad real (X — editar o confirmar en entrevista)
                        </label>
                        <textarea
                          id="xy-x-input"
                          rows={2}
                          value={xDraft}
                          onChange={(e) => setXDraft(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleSaveXy}
                        data-testid="save-step1-btn"
                        className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 cursor-pointer"
                      >
                        Guardar cambios XY
                      </button>

                      {/* Separación epistemológica */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-xs">
                          <h4 className="font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                            Evidencias (Hechos)
                          </h4>
                          <ul className="list-disc pl-4 space-y-1 text-[11px]">
                            {detail.caseRecord.xyAnalysis.evidence.length === 0 ? (
                              <li className="text-[var(--text-secondary)]">Sin hechos confirmados aún.</li>
                            ) : (
                              detail.caseRecord.xyAnalysis.evidence.map((e, i) => <li key={i}>{e}</li>)
                            )}
                          </ul>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 text-xs">
                          <h4 className="font-bold text-amber-800 dark:text-amber-300 mb-1">
                            Hipótesis e Inferencias
                          </h4>
                          <ul className="list-disc pl-4 space-y-1 text-[11px]">
                            {[
                              ...detail.caseRecord.xyAnalysis.hypotheses,
                              ...(detail.caseRecord.xyAnalysis.inferences || [])
                            ].map((h, i) => (
                              <li key={i}>{h}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-xs">
                          <h4 className="font-bold text-cyan-700 dark:text-cyan-300 mb-1">
                            Preguntas pendientes
                          </h4>
                          <ul className="list-disc pl-4 space-y-1 text-[11px]">
                            {detail.caseRecord.xyAnalysis.openQuestions.map((q, i) => (
                              <li key={i}>{q}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </section>

                    {/* Entrevista Conversacional Estructurada */}
                    <section className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
                      <div>
                        <h3 className="text-sm font-bold">Entrevista Adaptativa por Capas</h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          Cada pregunta explica por qué se formula. Podés editar respuestas, usar
                          “No sé” o “No aplica”.
                        </p>
                      </div>

                      <div className="space-y-4">
                        {detail.questions.map((q) => {
                          const saved = answerMap.get(q.id);
                          return (
                            <div
                              key={q.id}
                              data-testid={`question-card-${q.id}`}
                              className="p-4 rounded-xl bg-[var(--bg-subtle)] space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-mono font-bold text-blue-600">
                                  {q.id} · {q.layerLabel}
                                </span>
                                {saved && (
                                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                    Respondida: {saved.answerValue}
                                  </span>
                                )}
                              </div>
                              <div>
                                <h4 className="text-sm font-semibold">{q.text}</h4>
                                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                                  Por qué preguntamos esto: {q.rationale}
                                </p>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {q.options.map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleAnswer(q, 'option', opt.label)}
                                    className={`text-left p-3 rounded-lg border transition cursor-pointer bg-[var(--bg-surface)] ${
                                      saved?.answerValue === opt.label
                                        ? 'border-blue-600 ring-1 ring-blue-600/30'
                                        : 'border-[var(--border-subtle)] hover:border-blue-400'
                                    }`}
                                  >
                                    <p className="text-xs font-semibold">{opt.label}</p>
                                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                                      {opt.description}
                                    </p>
                                  </button>
                                ))}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  placeholder="Respuesta personalizada..."
                                  value={customInputs[q.id] ?? ''}
                                  onChange={(e) =>
                                    setCustomInputs((p) => ({ ...p, [q.id]: e.target.value }))
                                  }
                                  className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                                />
                                <input
                                  type="text"
                                  placeholder="Aclaración opcional"
                                  value={clarifications[q.id] ?? saved?.clarification ?? ''}
                                  onChange={(e) =>
                                    setClarifications((p) => ({ ...p, [q.id]: e.target.value }))
                                  }
                                  className="w-40 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const v = (customInputs[q.id] || '').trim();
                                    if (v) handleAnswer(q, 'custom', v);
                                  }}
                                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0A192F] text-white cursor-pointer"
                                >
                                  Guardar otro
                                </button>
                                {q.allowUnknown && (
                                  <button
                                    type="button"
                                    onClick={() => handleAnswer(q, 'unknown', 'No sé')}
                                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-100 text-amber-900 cursor-pointer"
                                  >
                                    No sé
                                  </button>
                                )}
                                {q.allowNotApplicable && (
                                  <button
                                    type="button"
                                    onClick={() => handleAnswer(q, 'not_applicable', 'No aplica')}
                                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-200 text-slate-800 cursor-pointer"
                                  >
                                    No aplica
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* Radar de Contradicciones y Hallazgos */}
                    <section className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                      <h3 className="text-sm font-bold">
                        Radar de Contradicciones, Hallazgos y Pendientes ({detail.findings.length})
                      </h3>
                      <div className="space-y-2">
                        {detail.findings.map((f) => (
                          <div
                            key={f.id}
                            className={`p-3 rounded-lg border text-xs ${
                              f.kind === 'contradiction'
                                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 text-rose-900 dark:text-rose-200'
                                : f.kind === 'pending_info' || f.kind === 'assumption' || f.kind === 'risk'
                                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 text-amber-900 dark:text-amber-200'
                                  : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                            }`}
                          >
                            <div className="flex justify-between font-mono font-bold mb-0.5">
                              <span>
                                {f.code} · {f.kind.toUpperCase()}
                              </span>
                              <span>{f.severity.toUpperCase()}</span>
                            </div>
                            <p className="font-semibold">{f.title}</p>
                            <p className="text-[11px] opacity-90">{f.description}</p>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Contexto SAP */}
                    {ctxDraft && (
                      <section className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                        <h3 className="text-sm font-bold">Contexto Técnico SAP</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <label htmlFor="ctx-prod" className="block font-semibold mb-1">
                              Producto
                            </label>
                            <input
                              id="ctx-prod"
                              type="text"
                              value={ctxDraft.product}
                              onChange={(e) => setCtxDraft({ ...ctxDraft, product: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                            />
                          </div>
                          <div>
                            <label htmlFor="ctx-rel" className="block font-semibold mb-1">
                              Release
                            </label>
                            <input
                              id="ctx-rel"
                              type="text"
                              value={ctxDraft.release}
                              onChange={(e) => setCtxDraft({ ...ctxDraft, release: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                            />
                          </div>
                          <div>
                            <label htmlFor="ctx-country" className="block font-semibold mb-1">
                              País
                            </label>
                            <input
                              id="ctx-country"
                              type="text"
                              value={ctxDraft.country}
                              onChange={(e) => setCtxDraft({ ...ctxDraft, country: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveContext}
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0A192F] text-white cursor-pointer"
                        >
                          Actualizar Contexto SAP
                        </button>
                      </section>
                    )}
                  </div>
                )}

                {studioTab === 'decision' && (
                  <DecisionStudio detail={detail} onSelectAlternative={handleSelectAlt} />
                )}

                {studioTab === 'spec' && (
                  <SpecificationStudio detail={detail} onSubmitReview={handleSubmitReview} />
                )}

                {studioTab === 'uat' && <UatIntelligencePanel detail={detail} />}

                {studioTab === 'presentation' && (
                  <section
                    data-testid="presentation-mode"
                    className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold flex items-center gap-2">
                        <Presentation className="w-5 h-5 text-blue-600" />
                        Modo Presentación Ejecutiva y Timeline de Decisiones
                      </h3>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="no-print px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                      >
                        Imprimir / PDF
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-xl bg-[var(--bg-subtle)]">
                        <strong className="block text-blue-600 mb-1">Necesidad Validada (X)</strong>
                        <p>{detail.caseRecord.xyAnalysis.xProblem}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-[var(--bg-subtle)]">
                        <strong className="block text-emerald-600 mb-1">
                          Recomendación ({detail.alternatives.find((a) => a.isRecommended)?.code})
                        </strong>
                        <p>{detail.alternatives.find((a) => a.isRecommended)?.title}</p>
                      </div>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)] mb-2">
                        Timeline de Decisiones ({detail.auditEvents.length})
                      </h4>
                      <ol className="space-y-1.5 text-xs font-mono">
                        {detail.auditEvents.map((ev) => (
                          <li
                            key={ev.id}
                            className="p-2 rounded-lg bg-[var(--bg-subtle)] flex justify-between gap-2"
                          >
                            <span>
                              <strong>{ev.eventType}</strong> · {ev.actor}
                            </span>
                            <span className="text-[var(--text-secondary)]">{ev.createdAt}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </section>
                )}
              </div>
            )}
          </main>

          {/* Área 3: Asistente Contextual (solo visible cuando hay un caso abierto) */}
          {detail && (
            <ContextAssistantPanel
              detail={detail}
              collapsed={assistantCollapsed}
              onToggleCollapse={() => setAssistantCollapsed((c) => !c)}
              onJumpToTab={(t) => setStudioTab(t)}
            />
          )}
        </div>
      </div>

      {/* Modales */}
      <NewCaseModal
        open={newCaseOpen}
        onClose={() => setNewCaseOpen(false)}
        onSubmit={async (payload) => {
          const created = await api.createCase(payload);
          await refreshAll(created);
          setSelectedId(created.caseRecord.id);
          setStudioTab('discovery');
          showToast(`Caso ${created.caseRecord.code} creado correctamente.`);
        }}
      />

      <KnowledgeModal open={kbOpen} onClose={() => setKbOpen(false)} />

      <IntegrationsModal
        open={integrationsOpen}
        aiStatus={aiStatus}
        onAiStatusUpdated={(st) => setAiStatus(st)}
        onClose={() => setIntegrationsOpen(false)}
      />

      <CommandPalette
        open={paletteOpen}
        cases={cases}
        darkMode={darkMode}
        onClose={() => setPaletteOpen(false)}
        onSelectCase={(id) => {
          setSelectedId(id);
          setStudioTab('discovery');
        }}
        onOpenNewCase={() => setNewCaseOpen(true)}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onGoCommandCenter={() => setSelectedId(null)}
      />
    </div>
  );
}
