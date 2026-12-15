import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Play,
  Search,
  Sparkles
} from 'lucide-react';
import type { CaseRecord, SapModule } from '../../shared/types.js';

interface Props {
  cases: CaseRecord[];
  onSelectCase: (id: string) => void;
  onQuickCreate: (reqText: string, module: SapModule) => Promise<void>;
  onOpenCommandPalette: () => void;
}

export const CommandCenter: React.FC<Props> = ({
  cases,
  onSelectCase,
  onQuickCreate,
  onOpenCommandPalette
}) => {
  const [quickInput, setQuickInput] = useState('');
  const [quickModule, setQuickModule] = useState<SapModule>('SAP_HCM_PY');
  const [creating, setCreating] = useState(false);

  const activeCases = cases.filter((c) => c.status !== 'archived');
  const inDiscovery = activeCases.filter((c) => c.status === 'in_discovery');
  const approved = activeCases.filter((c) => c.status === 'approved');
  const pendingInfo = activeCases.filter((c) => (c.context.unknowns?.length || 0) > 0);
  const vagueOrAlert = activeCases.filter((c) => c.xyAnalysis.isVague || c.xyAnalysis.isOutOfDomain);
  const lastCase = activeCases[0];

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    setCreating(true);
    try {
      await onQuickCreate(quickInput.trim(), quickModule);
      setQuickInput('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div data-testid="command-center" className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Hero Discovery Input */}
      <section className="rounded-2xl bg-[#0A192F] text-white p-6 sm:p-8 shadow-lg border border-[#1E3A5F]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-medium">
            <Compass className="w-3.5 h-3.5" />
            FDE SAP Discovery Intelligence 2.0 · Command Center
          </div>
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A5F] text-xs text-slate-200 hover:text-white cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-cyan-400" />
            Buscador rápido (Ctrl+K)
          </button>
        </div>

        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Transformá requerimientos SAP en diagnósticos verificables
        </h2>
        <p className="text-sm text-slate-300 mt-2 max-w-3xl">
          Introducí la solicitud del usuario clave en lenguaje natural. El motor separa el problema
          real (X) de la solución propuesta (Y), valida Fit-to-Standard y controla Readiness antes
          de generar especificaciones o UAT.
        </p>

        <form onSubmit={handleQuickSubmit} className="mt-6 space-y-3">
          <label htmlFor="cc-quick-req" className="sr-only">
            Requerimiento inicial en lenguaje natural
          </label>
          <textarea
            id="cc-quick-req"
            rows={2}
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder="Ej. Necesitamos desarrollar un programa Z y un CC-nómina custom para pagar un bono extraordinario por única vez..."
            className="w-full p-3.5 rounded-xl bg-[#112240] border border-[#1E3A5F] text-sm text-white placeholder:text-slate-400"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="cc-quick-mod" className="text-xs text-slate-300">
                Módulo inicial:
              </label>
              <select
                id="cc-quick-mod"
                value={quickModule}
                onChange={(e) => setQuickModule(e.target.value as SapModule)}
                className="px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A5F] text-xs text-slate-100"
              >
                <option value="SAP_HCM_PY">SAP HCM Nómina (PY)</option>
                <option value="SAP_HCM_PT">SAP HCM Tiempos (PT)</option>
                <option value="SF_TIME_TRACKING">SuccessFactors Time Tracking</option>
                <option value="SF_TIME_OFF">SuccessFactors Time Off</option>
                <option value="SF_ECP">SuccessFactors EC Payroll (ECP)</option>
                <option value="SF_EC">SuccessFactors Employee Central (EC)</option>
                <option value="SAP_FI">SAP Finanzas (FI)</option>
                <option value="SAP_CO">SAP Controlling (CO)</option>
                <option value="SAP_MM">SAP Compras / Materiales (MM)</option>
                <option value="SAP_SD">SAP Ventas y Distribución (SD)</option>
                <option value="SAP_OTHER">Otro módulo SAP</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              {lastCase && (
                <button
                  type="button"
                  onClick={() => onSelectCase(lastCase.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#112240] border border-[#1E3A5F] text-xs font-medium text-slate-200 hover:bg-[#1E3A5F] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-cyan-400" />
                  Continuar {lastCase.code}
                </button>
              )}
              <button
                type="submit"
                disabled={creating || !quickInput.trim()}
                data-testid="cc-start-discovery"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white shadow cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {creating ? 'Analizando...' : 'Iniciar nuevo Discovery'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Indicadores Operativos Reales */}
      <section aria-label="Indicadores del workspace" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Discoveries activos</span>
            <Clock className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-2xl font-bold mt-1">{inDiscovery.length}</p>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">En entrevista o análisis</p>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Pendientes de info</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold mt-1">{pendingInfo.length}</p>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">Con desconocidos abiertos</p>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Alertas / Vagos</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold mt-1">{vagueOrAlert.length}</p>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">Requieren precisión XY</p>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Aprobados vigentes</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold mt-1">{approved.length}</p>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">Con UAT desbloqueado</p>
        </div>
      </section>

      {/* Casos Recientes y Demostraciones */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Actividad reciente y casos de demostración</h3>
          <span className="text-xs text-[var(--text-secondary)]">
            Seleccioná un caso para abrir el Intelligent Workspace
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {activeCases.slice(0, 6).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCase(c.id)}
              className="text-left p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-blue-500 transition flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-mono font-bold text-blue-600">{c.code}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-subtle)]">
                    {c.status.toUpperCase()}
                  </span>
                </div>
                <h4 className="text-sm font-semibold line-clamp-2">{c.title}</h4>
                <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                  {c.requirementRaw}
                </p>
              </div>
              <div className="flex items-center justify-between text-[11px] text-blue-600 font-medium pt-2 border-t border-[var(--border-subtle)]">
                <span>{c.context.product}</span>
                <span className="inline-flex items-center gap-1">
                  Abrir <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
