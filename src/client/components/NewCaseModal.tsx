import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { SapContext, SapModule } from '../../shared/types.js';

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    requirementRaw: string;
    businessGoal?: string;
    context: SapContext;
  }) => Promise<void>;
}

export const NewCaseModal: React.FC<Props> = ({ open, onClose, onSubmit }) => {
  const [title, setTitle] = useState('');
  const [requirementRaw, setRequirementRaw] = useState('');
  const [businessGoal, setBusinessGoal] = useState('');
  const [module, setModule] = useState<SapModule>('SAP_HCM_PT');
  const [product, setProduct] = useState('SAP S/4HANA HCM (H4S4)');
  const [release, setRelease] = useState('S/4HANA 2023');
  const [country, setCountry] = useState('Argentina (AR)');
  const [process, setProcess] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3 || !requirementRaw.trim()) {
      setError('Ingresá un título (mín. 3 caracteres) y el requerimiento inicial.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        requirementRaw: requirementRaw.trim(),
        businessGoal: businessGoal.trim(),
        context: {
          module,
          product: product.trim() || 'SAP S/4HANA HCM',
          release: release.trim(),
          country: country.trim(),
          process: process.trim(),
          knownConfig: '',
          scope: '',
          stakeholders: '',
          constraints: '',
          unknowns: []
        }
      });
      setTitle('');
      setRequirementRaw('');
      setBusinessGoal('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear caso');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-case-title"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 id="new-case-title" className="text-lg font-bold text-slate-900">
            Nuevo Caso de Discovery SAP
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="nc-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Título corto del caso *
            </label>
            <input
              id="nc-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Regla de redondeo de fichadas en planta"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="nc-req" className="block text-xs font-semibold text-slate-700 mb-1">
              Requerimiento inicial del usuario clave *
            </label>
            <textarea
              id="nc-req"
              required
              rows={3}
              value={requirementRaw}
              onChange={(e) => setRequirementRaw(e.target.value)}
              placeholder="Ej. Necesitamos desarrollar una regla para redondear las fichadas de los empleados."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="nc-goal" className="block text-xs font-semibold text-slate-700 mb-1">
              Objetivo de negocio (opcional, editable luego)
            </label>
            <input
              id="nc-goal"
              type="text"
              value={businessGoal}
              onChange={(e) => setBusinessGoal(e.target.value)}
              placeholder="Ej. Controlar horas extra sin alterar marcaciones originales"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nc-mod" className="block text-xs font-semibold text-slate-700 mb-1">
                Módulo SAP
              </label>
              <select
                id="nc-mod"
                value={module}
                onChange={(e) => setModule(e.target.value as SapModule)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="SAP_HCM_PT">SAP HCM Tiempos (PT)</option>
                <option value="SAP_HCM_PY">SAP HCM Nómina (PY)</option>
                <option value="SF_EC">SuccessFactors Employee Central (EC)</option>
                <option value="SF_ECP">SuccessFactors EC Payroll (ECP)</option>
                <option value="SF_TIME_OFF">SuccessFactors Time Off</option>
                <option value="SF_TIME_TRACKING">SuccessFactors Time Tracking</option>
                <option value="SAP_FI">SAP Finanzas (FI)</option>
                <option value="SAP_CO">SAP Controlling (CO)</option>
                <option value="SAP_MM">SAP Compras / Materiales (MM)</option>
                <option value="SAP_SD">SAP Ventas y Distribución (SD)</option>
                <option value="SAP_OTHER">Otro módulo SAP</option>
              </select>
            </div>

            <div>
              <label htmlFor="nc-prod" className="block text-xs font-semibold text-slate-700 mb-1">
                Producto / Landscape
              </label>
              <input
                id="nc-prod"
                type="text"
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="nc-rel" className="block text-xs font-semibold text-slate-700 mb-1">
                Release / Support Package (o "No sé")
              </label>
              <input
                id="nc-rel"
                type="text"
                value={release}
                onChange={(e) => setRelease(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="nc-country" className="block text-xs font-semibold text-slate-700 mb-1">
                País / Localización
              </label>
              <input
                id="nc-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="nc-proc" className="block text-xs font-semibold text-slate-700 mb-1">
              Proceso operativo
            </label>
            <input
              id="nc-proc"
              type="text"
              value={process}
              onChange={(e) => setProcess(e.target.value)}
              placeholder="Ej. Evaluación de Tiempos PT60 / Cierre de Nómina"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="submit-new-case"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Creando...' : 'Crear y analizar caso'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
