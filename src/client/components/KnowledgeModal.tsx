import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Search, X } from 'lucide-react';
import type { KnowledgeCatalogItem } from '../../shared/types.js';
import { api } from '../api.js';

interface Props {
  open: boolean;
  onClose: () => void;
}

const VERIF_BADGE: Record<string, { label: string; cls: string }> = {
  verified: { label: 'Verificado', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  inferred: { label: 'Inferido', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  unverified: { label: 'No verificado', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
};

export const KnowledgeModal: React.FC<Props> = ({ open, onClose }) => {
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<KnowledgeCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api
      .listKnowledge(search)
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, [open, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kb-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            <h2 id="kb-modal-title" className="text-lg font-bold text-slate-900">
              Catálogo de Conocimiento Fit-to-Standard SAP
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar catálogo"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por tabla IMG, infotipo, transacción (ej. V_T559R, IT2006, CECO)..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div className="overflow-y-auto space-y-3 pr-1">
          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">Cargando catálogo...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Sin coincidencias.</p>
          ) : (
            items.map((k) => {
              const badge = VERIF_BADGE[k.verificationStatus] || VERIF_BADGE.unverified;
              return (
                <article key={k.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-mono font-bold text-blue-700">
                      {k.code} · v{k.catalogVersion}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">Revisado: {k.reviewedAt}</span>
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{k.title}</h3>
                  <p className="text-xs text-slate-700 mt-1">{k.standardCapability}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {k.imgObjects.map((obj) => (
                      <span
                        key={obj}
                        className="text-[11px] font-mono px-2 py-0.5 bg-white border border-slate-200 rounded text-slate-700"
                      >
                        {obj}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] text-slate-600 flex items-center gap-1">
                    <span>Fuente: {k.sourceTitle}</span>
                    <a
                      href={k.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-blue-600 hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
