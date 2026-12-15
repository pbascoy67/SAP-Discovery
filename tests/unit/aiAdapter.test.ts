import { describe, expect, it } from 'vitest';
import { HybridAIAdapter } from '../../src/server/ai/aiAdapter.js';
import { validateAndAnalyzeXy } from '../../src/server/engine/discoveryEngine.js';
import type { CaseRecord } from '../../src/shared/types.js';

const sampleCase: CaseRecord = {
  id: 'c-1',
  code: 'REQ-001',
  title: 'Test IA',
  status: 'in_discovery',
  isDemo: true,
  requirementRaw: 'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.',
  businessGoal: 'Control de tolerancias',
  xyAnalysis: validateAndAnalyzeXy(
    'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.',
    'Control de tolerancias'
  ),
  context: {
    module: 'SAP_HCM_PT',
    product: 'SAP S/4HANA HCM',
    release: '2023',
    country: 'AR',
    process: 'Tiempos',
    knownConfig: 'TM04',
    scope: 'Planta',
    stakeholders: 'RRHH',
    constraints: 'LCT',
    unknowns: []
  },
  materialHash: 'abc',
  createdAt: '2026-12-14',
  updatedAt: '2026-12-14',
  archivedAt: null
};

describe('Adaptador de IA Híbrido', () => {
  it('F16: opera en modo DEMO determinístico sin credenciales', async () => {
    const adapter = new HybridAIAdapter({ provider: 'demo', timeoutMs: 1000 });
    expect(adapter.getStatus().mode).toBe('demo');
    const outcome = await adapter.enrichCase(sampleCase);
    expect(outcome.usedMode).toBe('demo');
    expect(outcome.fallbackTriggered).toBe(false);
    expect(outcome.enrichment.suggestedQuestions.length).toBeGreaterThan(0);
  });

  it('F17: hace fallback visible ante respuesta inválida de esquema del proveedor', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: '{"invalid": true}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const adapter = new HybridAIAdapter({
      provider: 'openai_compatible',
      apiKey: 'fake-key-for-unit-test',
      timeoutMs: 2000,
      fetchImpl: mockFetch
    });

    const outcome = await adapter.enrichCase(sampleCase);
    expect(outcome.usedMode).toBe('demo');
    expect(outcome.fallbackTriggered).toBe(true);
    expect(outcome.fallbackReason).toContain('inválida');
  });

  it('F17: hace fallback visible ante timeout del proveedor', async () => {
    const mockTimeoutFetch = ((_url: string | URL | Request, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      })) as typeof fetch;

    const adapter = new HybridAIAdapter({
      provider: 'openai_compatible',
      apiKey: 'fake-key-for-unit-test',
      timeoutMs: 50,
      fetchImpl: mockTimeoutFetch
    });

    const outcome = await adapter.enrichCase(sampleCase);
    expect(outcome.usedMode).toBe('demo');
    expect(outcome.fallbackTriggered).toBe(true);
    expect(outcome.fallbackReason).toContain('Timeout');
  });

  it('F17: valida respuesta correcta de proveedor simulado sin fingir LIVE en modo demo', async () => {
    const validPayload = {
      suggestedQuestions: ['¿Cuál es el convenio colectivo aplicable?'],
      executiveSummary: 'Resumen validado por esquema Zod correctamente.',
      additionalRisks: ['Riesgo de retroactividad si aplica a meses cerrados.']
    };
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: JSON.stringify(validPayload) } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const adapter = new HybridAIAdapter({
      provider: 'openai_compatible',
      apiKey: 'fake-key-for-unit-test',
      timeoutMs: 2000,
      fetchImpl: mockFetch
    });

    const outcome = await adapter.enrichCase(sampleCase);
    expect(outcome.usedMode).toBe('live');
    expect(outcome.fallbackTriggered).toBe(false);
    expect(outcome.enrichment.executiveSummary).toBe(validPayload.executiveSummary);
  });
});
