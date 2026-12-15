import React, { useEffect, useState } from 'react';
import { Activity, CheckCircle2, Cpu, ShieldAlert, Trash2, X } from 'lucide-react';
import type {
  AIOperationLog,
  AIProviderId,
  AIProviderStatus
} from '../../shared/types.js';
import { api } from '../api.js';

interface Props {
  open: boolean;
  aiStatus: AIProviderStatus | null;
  onAiStatusUpdated: (st: AIProviderStatus) => void;
  onClose: () => void;
}

const PRESETS: Record<AIProviderId, { label: string; baseUrl: string; model: string }> = {
  demo: { label: 'Motor Determinístico (MODO DEMO)', baseUrl: '', model: 'deterministic-v2' },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-2.5-flash'
  },
  groq: {
    label: 'Groq Cloud (Llama / Mixtral)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile'
  },
  grok: {
    label: 'xAI Grok',
    baseUrl: 'https://api.x.ai/v1',
    model: 'grok-3-mini'
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini'
  },
  openai_compatible: {
    label: 'OpenAI Compatible',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini'
  }
};

export const IntegrationsModal: React.FC<Props> = ({
  open,
  aiStatus,
  onAiStatusUpdated,
  onClose
}) => {
  const [tab, setTab] = useState<'ai' | 'logs'>('ai');
  const [provider, setProvider] = useState<AIProviderId>(aiStatus?.provider || 'demo');
  const [enabled, setEnabled] = useState<boolean>(aiStatus?.enabled || false);
  const [model, setModel] = useState<string>(aiStatus?.model || 'gemini-2.5-flash');
  const [baseUrl, setBaseUrl] = useState<string>(aiStatus?.baseUrl || '');
  const [apiKey, setApiKey] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [logs, setLogs] = useState<AIOperationLog[]>([]);

  useEffect(() => {
    if (!open) return;
    setApiKey('');
    setFeedback(null);
    if (aiStatus) {
      setProvider(aiStatus.provider);
      setEnabled(aiStatus.enabled);
      setModel(aiStatus.model);
      setBaseUrl(aiStatus.baseUrl);
    }
    api
      .getAiLogs()
      .then((r) => setLogs(r.logs))
      .catch(() => {});
    // Solo al abrir el modal: no limpiar feedback cuando aiStatus cambia tras Probar/Guardar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleProviderChange = (next: AIProviderId) => {
    setProvider(next);
    setModel(PRESETS[next].model);
    setBaseUrl(PRESETS[next].baseUrl);
    if (next === 'demo') setEnabled(false);
    else setEnabled(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.saveAiConfig({
        provider,
        enabled,
        model,
        baseUrl,
        apiKey: apiKey.trim() || undefined
      });
      onAiStatusUpdated(res.status);
      setApiKey('');
      setFeedback({
        ok: true,
        msg:
          res.status.provider === 'demo' || !res.status.enabled
            ? 'Configuración guardada en MODO DEMO determinístico.'
            : 'Configuración y API Key guardadas en el servidor localhost. Presioná "Probar conexión" para verificar MODO LIVE.'
      });
    } catch (err) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Error guardando' });
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    if (provider === 'demo') return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.saveAiConfig({
        provider,
        enabled: false,
        model,
        baseUrl,
        clearApiKey: true
      });
      onAiStatusUpdated(res.status);
      setApiKey('');
      setFeedback({
        ok: true,
        msg: `API Key de ${PRESETS[provider].label} eliminada del servidor local.`
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      await api.saveAiConfig({
        provider,
        enabled,
        model,
        baseUrl,
        apiKey: apiKey.trim() || undefined
      });
      setApiKey('');
      const res = await api.testAiConnection();
      onAiStatusUpdated(res.status);
      setFeedback({
        ok: res.ok,
        msg: res.ok
          ? `Conexión verificada en ${res.durationMs} ms (Tokens: ${res.tokensTotal ?? 'N/D'}). MODO LIVE activo.`
          : `Fallo de conexión: ${res.error}`
      });
      const logRes = await api.getAiLogs();
      setLogs(logRes.logs);
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'No se pudo verificar la conexión'
      });
      const st = await api.getAiConfig().catch(() => null);
      if (st) onAiStatusUpdated(st.status);
      const logRes = await api.getAiLogs().catch(() => null);
      if (logRes) setLogs(logRes.logs);
    } finally {
      setTesting(false);
    }
  };

  const providerHasKey =
    provider !== 'demo' && Boolean(aiStatus?.configuredProviders?.includes(provider));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="int-modal-title"
    >
      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-2xl max-w-3xl w-full p-6 shadow-xl border border-[var(--border-subtle)] max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-600" />
            <h2 id="int-modal-title" className="text-lg font-bold">
              Configuración IA (Localhost)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración IA"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="flex gap-2 border-b border-[var(--border-subtle)] pb-2 mb-4">
          <button
            type="button"
            onClick={() => setTab('ai')}
            data-testid="tab-ai-config"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'ai' ? 'bg-blue-600 text-white' : 'bg-[var(--bg-subtle)]'
            }`}
          >
            Configuración IA
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            data-testid="tab-ai-logs"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'logs' ? 'bg-blue-600 text-white' : 'bg-[var(--bg-subtle)]'
            }`}
          >
            Registro IA ({logs.length})
          </button>
        </div>

        <div className="overflow-y-auto pr-1 space-y-4">
          {tab === 'ai' && (
            <div className="space-y-4">
              {/* Estado actual */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-blue-600" />
                  <span>
                    Estado actual:{' '}
                    <strong data-testid="modal-ai-mode">
                      {aiStatus?.mode === 'live'
                        ? 'MODO LIVE (Verificado)'
                        : aiStatus?.mode === 'fallback'
                          ? 'MODO FALLBACK (Reglas determinísticas)'
                          : 'MODO DEMO (Motor determinístico)'}
                    </strong>
                  </span>
                </div>
                <span className="font-mono text-[11px]">
                  {aiStatus?.providerName} · {aiStatus?.model}
                </span>
              </div>

              {aiStatus?.configuredProviders && aiStatus.configuredProviders.length > 0 && (
                <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5">
                  <span>Claves guardadas en localhost para:</span>
                  {aiStatus.configuredProviders.map((cp) => (
                    <span
                      key={cp}
                      className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-semibold"
                    >
                      {cp}
                    </span>
                  ))}
                </div>
              )}

              {feedback && (
                <div
                  role="status"
                  className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
                    feedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="ai-provider" className="block font-semibold mb-1">
                    Proveedor de IA
                  </label>
                  <select
                    id="ai-provider"
                    value={provider}
                    onChange={(e) => handleProviderChange(e.target.value as AIProviderId)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  >
                    {Object.entries(PRESETS).map(([id, p]) => (
                      <option key={id} value={id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ai-model" className="block font-semibold mb-1">
                    Modelo
                  </label>
                  <input
                    id="ai-model"
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    disabled={provider === 'demo'}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] disabled:opacity-50"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ai-baseurl" className="block font-semibold mb-1">
                    Base URL
                  </label>
                  <input
                    id="ai-baseurl"
                    type="text"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    disabled={provider === 'demo'}
                    placeholder="https://generativelanguage.googleapis.com"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] disabled:opacity-50"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ai-apikey" className="block font-semibold mb-1">
                    API Key de {PRESETS[provider].label} (guardada en servidor localhost, nunca en
                    localStorage)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="ai-apikey"
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      disabled={provider === 'demo'}
                      placeholder={
                        providerHasKey
                          ? '•••••••• (Guardada en localhost — dejá vacío para conservar o pegá otra)'
                          : 'Pegá tu API Key manualmente...'
                      }
                      className="flex-1 px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] disabled:opacity-50"
                    />
                    {providerHasKey && (
                      <button
                        type="button"
                        onClick={handleClearKey}
                        title="Quitar API Key guardada de este proveedor"
                        className="px-3 py-2 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={provider === 'demo'}
                  onChange={(e) => setEnabled(e.target.checked)}
                />
                <span>Activar modo IA generativa (si falla, se activa fallback determinístico)</span>
              </label>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  data-testid="save-ai-config-btn"
                  className="px-4 py-2 rounded-lg bg-[#0A192F] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  {saving ? 'Guardando...' : 'Guardar en localhost'}
                </button>
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={testing || provider === 'demo' || !enabled}
                  data-testid="test-ai-connection-btn"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-40 cursor-pointer"
                >
                  {testing ? 'Probando llamada real...' : 'Probar conexión (llamada real)'}
                </button>
              </div>
            </div>
          )}

          {tab === 'logs' && (
            <div className="space-y-2 text-xs">
              {logs.length === 0 ? (
                <p className="text-[var(--text-secondary)] py-6 text-center">
                  Aún no se registraron operaciones de IA.
                </p>
              ) : (
                logs.map((l) => (
                  <div
                    key={l.id}
                    className="p-2.5 rounded-lg bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-mono font-bold">
                        <Activity className="w-3.5 h-3.5 text-cyan-600" />
                        <span>{l.operationType}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            l.modeUsed === 'live'
                              ? 'bg-emerald-100 text-emerald-800'
                              : l.modeUsed === 'fallback'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {l.modeUsed.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {l.provider} · {l.model} · {l.durationMs} ms · Tokens:{' '}
                        {l.tokensTotal ?? 'N/D'}
                      </p>
                      {l.errorMessage && <p className="text-[11px] text-rose-600">{l.errorMessage}</p>}
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                      {l.createdAt}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
