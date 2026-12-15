import React from 'react';
import { PlugZap, X } from 'lucide-react';
import type { FdeIntegrationAdapterStatus } from '../../shared/types.js';

interface Props {
  open: boolean;
  integrations: FdeIntegrationAdapterStatus[];
  onClose: () => void;
}

export const IntegrationsModal: React.FC<Props> = ({ open, integrations, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="int-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <PlugZap className="w-5 h-5 text-slate-700" />
            <h2 id="int-modal-title" className="text-lg font-bold text-slate-900">
              Integraciones FDE Opcionales (v1.0 Local)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar integraciones"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-600 mb-4">
          En la versión 1.0 autónoma local, los adaptadores externos se mantienen desacoplados con
          contratos de exportación interoperables (JSON/CSV) y estado explícito{' '}
          <strong>NOT CONNECTED</strong>.
        </p>

        <div className="space-y-2.5">
          {integrations.map((intg) => (
            <div
              key={intg.id}
              className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-3"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{intg.name}</h3>
                <p className="text-xs text-slate-600 mt-0.5">{intg.description}</p>
                <p className="text-[11px] font-mono text-slate-500 mt-1">
                  Contrato: {intg.exportContract}
                </p>
              </div>
              <span className="shrink-0 text-[10px] font-mono font-bold px-2 py-1 rounded bg-slate-200 text-slate-700">
                {intg.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
