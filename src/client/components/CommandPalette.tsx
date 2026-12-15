import React, { useEffect, useState } from 'react';
import { Command, Moon, Plus, Search, Sun, X } from 'lucide-react';
import type { CaseRecord } from '../../shared/types.js';

interface Props {
  open: boolean;
  cases: CaseRecord[];
  darkMode: boolean;
  onClose: () => void;
  onSelectCase: (id: string) => void;
  onOpenNewCase: () => void;
  onToggleTheme: () => void;
  onGoCommandCenter: () => void;
}

export const CommandPalette: React.FC<Props> = ({
  open,
  cases,
  darkMode,
  onClose,
  onSelectCase,
  onOpenNewCase,
  onToggleTheme,
  onGoCommandCenter
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const filtered = cases.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return `${c.code} ${c.title} ${c.context.product}`.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-start justify-center pt-20 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden">
        <div className="p-3 border-b border-[var(--border-subtle)] flex items-center gap-2">
          <Search className="w-4 h-4 text-cyan-600 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar caso o ejecutar acción rápida..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Command Palette"
            className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          <div className="px-2 py-1 text-[10px] font-bold uppercase text-[var(--text-secondary)]">
            Acciones rápidas
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenNewCase();
              onClose();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
          >
            <Plus className="w-4 h-4 text-blue-600" />
            <span>Crear nuevo Discovery</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onGoCommandCenter();
              onClose();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
          >
            <Command className="w-4 h-4 text-cyan-600" />
            <span>Ir a Discovery Command Center</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleTheme();
              onClose();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-slate-600" />}
            <span>Cambiar a {darkMode ? 'Modo Claro' : 'Modo Oscuro'}</span>
          </button>

          <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase text-[var(--text-secondary)]">
            Casos ({filtered.length})
          </div>
          {filtered.slice(0, 8).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onSelectCase(c.id);
                onClose();
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
            >
              <span className="truncate">
                <strong className="font-mono text-blue-600 mr-2">{c.code}</strong>
                {c.title}
              </span>
              <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                {c.status.toUpperCase()}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
