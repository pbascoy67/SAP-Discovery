import React from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Plus,
  Search,
  Sparkles
} from 'lucide-react';
import type { CaseRecord } from '../../shared/types.js';

interface Props {
  cases: CaseRecord[];
  selectedId: string | null;
  collapsed: boolean;
  search: string;
  statusFilter: string;
  moduleFilter: string;
  includeArchived: boolean;
  onToggleCollapse: () => void;
  onGoCommandCenter: () => void;
  onSearchChange: (v: string) => void;
  onStatusFilterChange: (v: string) => void;
  onModuleFilterChange: (v: string) => void;
  onIncludeArchivedChange: (v: boolean) => void;
  onSelectCase: (id: string) => void;
  onOpenNewCase: () => void;
}

const STATUS_META: Record<string, { label: string; dot: string }> = {
  draft: { label: 'Borrador', dot: 'bg-slate-400' },
  in_discovery: { label: 'En Discovery', dot: 'bg-cyan-400' },
  in_review: { label: 'En Revisión', dot: 'bg-amber-400' },
  approved: { label: 'Aprobado', dot: 'bg-emerald-400' },
  rejected: { label: 'Rechazado', dot: 'bg-rose-400' },
  archived: { label: 'Archivado', dot: 'bg-slate-500' }
};

export const NavSidebar: React.FC<Props> = ({
  cases,
  selectedId,
  collapsed,
  search,
  statusFilter,
  moduleFilter,
  includeArchived,
  onToggleCollapse,
  onGoCommandCenter,
  onSearchChange,
  onStatusFilterChange,
  onModuleFilterChange,
  onIncludeArchivedChange,
  onSelectCase,
  onOpenNewCase
}) => {
  return (
    <aside
      aria-label="Navegación de casos FDE"
      className={`no-print shrink-0 bg-[#0A192F] text-slate-100 border-b lg:border-b-0 lg:border-r border-[#1E3A5F] flex flex-col transition-all duration-200 ${
        collapsed ? 'w-full lg:w-16' : 'w-full lg:w-76'
      }`}
    >
      {/* Top Brand + Collapse */}
      <div className="p-3.5 border-b border-[#1E3A5F] flex items-center justify-between gap-2">
        {!collapsed && (
          <button
            type="button"
            onClick={onGoCommandCenter}
            data-testid="nav-command-center"
            className="flex items-center gap-2.5 text-left hover:opacity-90 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 text-white flex items-center justify-center font-bold text-xs shadow">
              FDE
            </div>
            <div>
              <span className="block text-xs font-bold tracking-wide text-white">
                SAP Discovery 2.0
              </span>
              <span className="block text-[10px] text-cyan-300">FDE Toolkit 2027</span>
            </div>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expandir navegación' : 'Colapsar navegación'}
          className="p-1.5 rounded-lg text-slate-300 hover:bg-[#112240] hover:text-white cursor-pointer"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Actions */}
      <div className="p-3 space-y-2 border-b border-[#1E3A5F]">
        <button
          type="button"
          onClick={onGoCommandCenter}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
            !selectedId
              ? 'bg-[#112240] text-cyan-300 border border-cyan-500/30'
              : 'text-slate-300 hover:bg-[#112240] hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Command Center</span>}
        </button>

        <button
          type="button"
          onClick={onOpenNewCase}
          data-testid="new-case-btn"
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Nuevo Discovery</span>}
        </button>
      </div>

      {!collapsed && (
        <>
          {/* Search & Filters */}
          <div className="p-3 space-y-2 border-b border-[#1E3A5F]">
            <div className="relative">
              <label htmlFor="nav-case-search" className="sr-only">
                Buscar casos
              </label>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                id="nav-case-search"
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar caso, módulo o país..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-[#112240] border border-[#1E3A5F] text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Filtrar por estado"
                value={statusFilter}
                onChange={(e) => onStatusFilterChange(e.target.value)}
                className="text-[11px] rounded-lg px-2 py-1.5 bg-[#112240] border border-[#1E3A5F] text-slate-200"
              >
                <option value="ALL">Estado: Todos</option>
                <option value="in_discovery">En Discovery</option>
                <option value="approved">Aprobados</option>
                <option value="rejected">Rechazados</option>
                <option value="archived">Archivados</option>
              </select>

              <select
                aria-label="Filtrar por módulo SAP"
                value={moduleFilter}
                onChange={(e) => onModuleFilterChange(e.target.value)}
                className="text-[11px] rounded-lg px-2 py-1.5 bg-[#112240] border border-[#1E3A5F] text-slate-200"
              >
                <option value="ALL">Módulo: Todos</option>
                <option value="SAP_HCM_PT">HCM PT</option>
                <option value="SAP_HCM_PY">HCM PY</option>
                <option value="SF_EC">SF EC</option>
                <option value="SF_ECP">SF ECP</option>
                <option value="SF_TIME_OFF">Time Off</option>
                <option value="SF_TIME_TRACKING">Time Tracking</option>
                <option value="SAP_FI">SAP FI</option>
                <option value="SAP_CO">SAP CO</option>
                <option value="SAP_MM">SAP MM</option>
                <option value="SAP_SD">SAP SD</option>
                <option value="SAP_OTHER">Otro SAP</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => onIncludeArchivedChange(e.target.checked)}
                className="rounded border-slate-500 bg-[#112240]"
              />
              <Archive className="w-3 h-3" />
              Mostrar archivados
            </label>
          </div>

          {/* Case List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 max-h-[55vh] lg:max-h-none">
            <div className="px-1.5 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Discoveries ({cases.length})</span>
              <Sparkles className="w-3 h-3 text-cyan-400" />
            </div>
            {cases.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6 px-2">
                Sin resultados para el filtro actual.
              </p>
            ) : (
              cases.map((c) => {
                const st = STATUS_META[c.status] || STATUS_META.draft;
                const active = c.id === selectedId || c.code === selectedId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCase(c.id)}
                    data-testid={`case-item-${c.code}`}
                    className={`w-full text-left p-2.5 rounded-lg transition cursor-pointer border ${
                      active
                        ? 'bg-[#112240] border-cyan-400/60 shadow-sm'
                        : 'bg-transparent border-transparent hover:bg-[#112240]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span className="text-[11px] font-mono font-semibold text-cyan-300">
                        {c.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {c.isDemo && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            DEMO
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-300">
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs font-medium text-slate-100 line-clamp-2 leading-snug">
                      {c.title}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">
                      {c.context.product} · {c.context.country || 'País pendiente'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </>
      )}
    </aside>
  );
};
