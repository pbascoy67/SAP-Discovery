import { z } from 'zod';
import type { AIProviderStatus, CaseRecord } from '../../shared/types.js';

export const AIEnrichmentSchema = z.object({
  suggestedQuestions: z.array(z.string().min(5)).max(3),
  executiveSummary: z.string().min(10),
  additionalRisks: z.array(z.string().min(5)).max(4)
});

export type AIEnrichmentResult = z.infer<typeof AIEnrichmentSchema>;

export interface AIAdapterOutcome {
  usedMode: 'demo' | 'live';
  providerName: string;
  fallbackTriggered: boolean;
  fallbackReason: string | null;
  enrichment: AIEnrichmentResult;
}

export interface AIAdapterConfig {
  provider: 'demo' | 'openai_compatible' | 'gemini';
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

export function loadAIConfigFromEnv(): AIAdapterConfig {
  const rawProvider = (process.env.LLM_PROVIDER || 'demo').toLowerCase();
  const provider =
    rawProvider === 'openai_compatible' || rawProvider === 'gemini' ? rawProvider : 'demo';
  const apiKey = process.env.LLM_API_KEY?.trim() || undefined;
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS || 8000);
  return {
    provider: apiKey ? provider : 'demo',
    apiKey,
    baseUrl: process.env.LLM_BASE_URL?.trim() || undefined,
    model: process.env.LLM_MODEL?.trim() || undefined,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 8000
  };
}

export class HybridAIAdapter {
  private lastFallbackReason: string | null = null;
  private config: AIAdapterConfig;

  constructor(config?: AIAdapterConfig) {
    this.config = config || loadAIConfigFromEnv();
  }

  public getStatus(): AIProviderStatus {
    const isLiveConfigured =
      this.config.provider !== 'demo' && Boolean(this.config.apiKey);
    return {
      mode: isLiveConfigured ? 'live' : 'demo',
      providerName: isLiveConfigured
        ? `${this.config.provider} (${this.config.model || 'modelo por defecto'})`
        : 'Motor Determinístico DEMO (Sin credenciales)',
      isLiveConfigured,
      fallbackActive: Boolean(this.lastFallbackReason),
      lastFallbackReason: this.lastFallbackReason
    };
  }

  public async enrichCase(caseRecord: CaseRecord): Promise<AIAdapterOutcome> {
    const isLiveConfigured =
      this.config.provider !== 'demo' && Boolean(this.config.apiKey);

    if (!isLiveConfigured) {
      return {
        usedMode: 'demo',
        providerName: 'Motor Determinístico DEMO (Sin credenciales)',
        fallbackTriggered: false,
        fallbackReason: null,
        enrichment: this.buildDeterministicFallback(caseRecord)
      };
    }

    const fetchFn = this.config.fetchImpl || fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const sanitizedPayload = {
        module: caseRecord.context.module,
        product: caseRecord.context.product,
        release: caseRecord.context.release,
        requirementSummary: caseRecord.requirementRaw.slice(0, 500)
      };

      const url =
        this.config.provider === 'gemini'
          ? `${this.config.baseUrl || 'https://generativelanguage.googleapis.com'}/v1beta/models/${this.config.model || 'gemini-2.0-flash'}:generateContent`
          : `${this.config.baseUrl || 'https://api.openai.com/v1'}/chat/completions`;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (this.config.provider === 'gemini') {
        headers['x-goog-api-key'] = this.config.apiKey!;
      } else {
        headers.Authorization = `Bearer ${this.config.apiKey!}`;
      }

      const body =
        this.config.provider === 'gemini'
          ? JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Eres un consultor SAP. Responde solo JSON válido con keys suggestedQuestions, executiveSummary, additionalRisks para: ${JSON.stringify(sanitizedPayload)}`
                    }
                  ]
                }
              ]
            })
          : JSON.stringify({
              model: this.config.model || 'gpt-4o-mini',
              temperature: 0.1,
              messages: [
                {
                  role: 'system',
                  content:
                    'Eres un consultor funcional SAP. Devuelve únicamente JSON válido con keys: suggestedQuestions (array), executiveSummary (string), additionalRisks (array).'
                },
                {
                  role: 'user',
                  content: JSON.stringify(sanitizedPayload)
                }
              ]
            });

      const response = await fetchFn(url, {
        method: 'POST',
        headers,
        body,
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} del proveedor LLM`);
      }

      const rawJson = (await response.json()) as Record<string, unknown>;
      const textContent = this.extractTextFromProviderResponse(rawJson);
      const parsedJson = JSON.parse(textContent);
      const validated = AIEnrichmentSchema.parse(parsedJson);

      this.lastFallbackReason = null;
      return {
        usedMode: 'live',
        providerName: this.config.provider,
        fallbackTriggered: false,
        fallbackReason: null,
        enrichment: validated
      };
    } catch (err) {
      const reason =
        err instanceof Error && err.name === 'AbortError'
          ? `Timeout tras ${this.config.timeoutMs} ms al consultar proveedor IA`
          : err instanceof Error
            ? `Error o respuesta inválida del proveedor IA: ${err.message}`
            : 'Error desconocido del proveedor IA';

      this.lastFallbackReason = reason;
      return {
        usedMode: 'demo',
        providerName: 'Motor Determinístico DEMO (Fallback activo)',
        fallbackTriggered: true,
        fallbackReason: reason,
        enrichment: this.buildDeterministicFallback(caseRecord)
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private extractTextFromProviderResponse(raw: Record<string, unknown>): string {
    if (this.config.provider === 'gemini') {
      const candidates = raw.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
      const text = candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Respuesta Gemini sin texto JSON');
      return text;
    }
    const choices = raw.choices as Array<{ message?: { content?: string } }> | undefined;
    const text = choices?.[0]?.message?.content;
    if (!text) throw new Error('Respuesta OpenAI-compatible sin contenido');
    return text;
  }

  private buildDeterministicFallback(caseRecord: CaseRecord): AIEnrichmentResult {
    return {
      suggestedQuestions: [
        `¿Se verificó si el estándar de ${caseRecord.context.product} cubre el requerimiento sin código Z?`,
        '¿Existen fechas de corte o períodos cerrados que restrinjan la puesta en productivo?'
      ],
      executiveSummary: `Síntesis determinística (MODO DEMO) para ${caseRecord.code}: ${caseRecord.xyAnalysis.xProblem}`,
      additionalRisks: [
        'Validar impacto en nómina y retroactividad antes de aprobar paso a QAS.',
        'Confirmar disponibilidad exacta en el release declarado del cliente.'
      ]
    };
  }
}
