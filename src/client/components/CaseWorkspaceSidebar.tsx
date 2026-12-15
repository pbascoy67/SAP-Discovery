import React from 'react';
import { Archive, FolderOpen, Plus, RotateCcw, Search } from 'lucide-react';
import type { CaseRecord } from '../../shared/types.js';

interface Props {
  cases: CaseRecord[];
  selectedId: string | null;
  search: string;
  statusFilter: string;
  moduleFilter: string;
  includeArchived: boolean;
  onSearchChange: (v: string) => void;
  onStatusFilterChange: (v: string) => void;
  onModuleFilterChange: (v: string) => void;
  onIncludeArchivedChange: (v: boolean) => void;
  onSelectCase: (id: string) => void;
  onOpenNewCase: () => void;
}

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  draft: { label: 'Borrador', cls: 'bg-slate-100 text-slate-700' },
  in_discovery: { label: 'En Discovery', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  in_review: { label: 'En Revisión', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  approved: { label: 'Aprobado', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'Rechazado', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  archived: { label: 'Archivado', cls: 'bg-slate-200 text-slate-600' }
};

export const CaseWorkspaceSidebar: React.FC<Props> = ({
  cases,
  selectedId,
  search,
  statusFilter,
  moduleFilter,
  includeArchived,
  onSearchChange,
  onStatusFilterChange,
  onModuleFilterChange,
  onIncludeArchivedChange,
  onSelectCase,
  onOpenNewCase
}) => {
  return (
    <aside
      aria-label="Workspace de casos"
      className="no-print w-full lg:w-80 shrink-0 bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3 h-fit"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-blue-600" />
          Casos ({cases.length})
        </h2>
        <button
          type="button"
          onClick={onOpenNewCase}
          data-testid="new-case-btn"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Nuevo Caso
        </button>
      </div>

      <div className="relative">
        <label htmlFor="case-search" className="sr-only">
          Buscar casos
        </label>
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          id="case-search"
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar por código, texto o país..."
          className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
        />
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="status-filter" className="sr-only">
          Filtrar por estado
        </label>
        <select
          id="status-filter"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="flex-1 text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
        >
          <option value="ALL">Todos los estados</option>
          <option value="in_discovery">En Discovery</option>
          <option value="approved">Aprobados</option>
          <option value="rejected">Rechazados</option>
          <option value="archived">Archivados</option>
        </select>

        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => onIncludeArchivedChange(e.target.checked)}
            className="rounded border-slate-300"
          />
          <Archive className="w-3.5 h-3.5" />
          Archivados
        </label>
      </div>

      <div>
        <label htmlFor="module-filter" className="sr-only">
          Filtrar por módulo SAP
        </label>
        <select
          id="module-filter"
          value={moduleFilter}
          onChange={(e) => onModuleFilterChange(e.target.value)}
          className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white"
        >
          <option value="ALL">Todos los módulos SAP</option>
          <option value="SAP_HCM_PT">SAP HCM Tiempos (PT)</option>
          <option value="SAP_HCM_PY">SAP HCM Nómina (PY)</option>
          <option value="SF_EC">SuccessFactors EC</option>
          <option value="SF_ECP">SuccessFactors ECP</option>
          <option value="SF_TIME_OFF">SF Time Off</option>
          <option value="SF_TIME_TRACKING">SF Time Tracking</option>
          <option value="SAP_FI">SAP Finanzas (FI)</option>
          <option value="SAP_CO">SAP Controlling (CO)</option>
          <option value="SAP_MM">SAP Compras / Materiales (MM)</option>
          <option value="SAP_SD">SAP Ventas y Distribución (SD)</option>
          <option value="SAP_OTHER">Otro módulo</option>
        </select>
      </div>

      <ul className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto pr-1" role="list">
        {cases.length === 0 ? (
          <li className="text-xs text-slate-500 text-center py-6 border border-dashed border-slate-200 rounded-lg">
            No hay casos que coincidan con el filtro.
          </li>
        ) : (
          cases.map((c) => {
            const st = STATUS_LABELS[c.status] || STATUS_LABELS.draft;
            const active = c.id === selectedId || c.code === selectedId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelectCase(c.id)}
                  data-testid={`case-item-${c.code}`}
                  className={`w-full text-left p-3 rounded-lg border transition cursor-pointer ${
                    active
                      ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="text-[11px] font-mono font-semibold text-slate-700">
                      {c.code}
                    </span>
                    <div className="flex items-center gap-1">
                      {c.isDemo && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                          DEMO
                        </span>
                      )}
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs font-medium text-slate-900 line-clamp-2">{c.title}</p>
                  <p className="text-[11px] text-slate-500 mt-1 truncate">
                    {c.context.product} · {c.context.country || 'País N/D'}
                  </p>
                </button>
              </li>
            );
          })
        )}
      </ul>

      <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
        <span>Persistencia local en SQLite activa.</span>
      </div>
    </aside>
  );
};
