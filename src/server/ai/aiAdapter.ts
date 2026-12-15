import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type {
  AIOperationLog,
  AIProviderId,
  AIProviderStatus,
  Alternative,
  CaseRecord,
  Finding,
  FunctionalSpec,
  ImpactAnalysis,
  InterviewAnswer,
  InterviewQuestion,
  KnowledgeCatalogItem,
  ReviewRecord,
  SapContext,
  UatScenario
} from '../../shared/types.js';

export const AIEnrichmentSchema = z.object({
  suggestedQuestions: z.array(z.string().min(5)).max(3),
  executiveSummary: z.string().min(10),
  additionalRisks: z.array(z.string().min(5)).max(4)
});

export type AIEnrichmentResult = z.infer<typeof AIEnrichmentSchema>;

export const AIXyInterpretationSchema = z.object({
  xProblem: z.string().min(10),
  yProposedSolution: z.string().min(5),
  hypotheses: z.array(z.string().min(5)).min(1).max(4),
  inferences: z.array(z.string().min(5)).max(3),
  openQuestions: z.array(z.string().min(5)).min(1).max(4)
});

export const AIQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string().min(2),
        layer: z.enum(['objective', 'legal_constraints', 'sap_config', 'integration_impact']),
        layerLabel: z.string().min(3),
        text: z.string().min(10),
        rationale: z.string().min(8),
        options: z
          .array(
            z.object({
              id: z.string().min(1),
              label: z.string().min(3),
              description: z.string().min(3)
            })
          )
          .min(2)
          .max(4)
      })
    )
    .min(1)
    .max(4)
});

export const AIAlternativesImpactSchema = z.object({
  alternatives: z
    .array(
      z.object({
        code: z.string().min(3),
        category: z.enum(['standard_config', 'process_redesign', 'extension_z']),
        title: z.string().min(5),
        summary: z.string().min(10),
        pros: z.array(z.string().min(3)).min(1).max(4),
        cons: z.array(z.string().min(3)).min(1).max(4),
        risks: z.array(z.string().min(3)).min(1).max(4),
        impactLevel: z.enum(['low', 'medium', 'high', 'critical']),
        effortQualitative: z.string().min(3),
        prerequisites: z.array(z.string().min(3)).min(1).max(4),
        assumptions: z.array(z.string().min(3)).min(1).max(4),
        rationale: z.string().min(5),
        isRecommended: z.boolean()
      })
    )
    .min(2)
    .max(3),
  impact: z.object({
    functionalDependencies: z.array(z.string().min(3)).min(1).max(4),
    ecEcpIntegration: z.string().min(5),
    payrollImpact: z.string().min(5),
    retroactivityImpact: z.string().min(5),
    countryCompliance: z.string().min(5),
    specialistReviewsRequired: z.array(z.string().min(3)).min(1).max(4)
  })
});

export const AISpecUatSchema = z.object({
  functionalRules: z.array(z.string().min(5)).min(2).max(6),
  exceptionsAndControls: z.array(z.string().min(5)).min(1).max(5),
  scenarios: z
    .array(
      z.object({
        code: z.string().min(3),
        scenarioType: z.enum(['positive', 'negative', 'exception']),
        title: z.string().min(5),
        preconditions: z.string().min(5),
        steps: z.array(z.string().min(3)).min(2).max(5),
        expectedResult: z.string().min(5)
      })
    )
    .min(3)
    .max(5)
});

export interface AIAdapterOutcome {
  usedMode: 'demo' | 'live';
  providerName: string;
  fallbackTriggered: boolean;
  fallbackReason: string | null;
  enrichment: AIEnrichmentResult;
}

export interface AIAdapterConfig {
  provider: AIProviderId;
  enabled?: boolean;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  db?: DatabaseSync;
  persistConfigPath?: string;
}

export const PROVIDER_DEFAULTS: Record<AIProviderId, { name: string; baseUrl: string; model: string }> = {
  demo: {
    name: 'Motor Determinístico DEMO',
    baseUrl: '',
    model: 'deterministic-v2'
  },
  gemini: {
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-2.5-flash'
  },
  groq: {
    name: 'Groq Cloud (Llama / Mixtral)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile'
  },
  grok: {
    name: 'xAI Grok',
    baseUrl: 'https://api.x.ai/v1',
    model: 'grok-3-mini'
  },
  openrouter: {
    name: 'OpenRouter (OpenAI-compatible)',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini'
  },
  openai_compatible: {
    name: 'OpenAI Compatible',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini'
  }
};

function resolveEnvApiKey(provider: AIProviderId): string | undefined {
  if (process.env.LLM_API_KEY?.trim()) return process.env.LLM_API_KEY.trim();
  if (provider === 'gemini' && process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (provider === 'groq' && process.env.GROQ_API_KEY?.trim()) {
    return process.env.GROQ_API_KEY.trim();
  }
  if (provider === 'grok' && (process.env.XAI_API_KEY?.trim() || process.env.GROK_API_KEY?.trim())) {
    return process.env.XAI_API_KEY?.trim() || process.env.GROK_API_KEY?.trim();
  }
  if (provider === 'openrouter' && process.env.OPENROUTER_API_KEY?.trim()) {
    return process.env.OPENROUTER_API_KEY.trim();
  }
  if (provider === 'openai_compatible' && process.env.OPENAI_API_KEY?.trim()) {
    return process.env.OPENAI_API_KEY.trim();
  }
  return undefined;
}

export function loadAIConfigFromEnv(): AIAdapterConfig {
  const rawProvider = (process.env.LLM_PROVIDER || 'demo').toLowerCase() as AIProviderId;
  const provider: AIProviderId =
    rawProvider in PROVIDER_DEFAULTS ? rawProvider : 'demo';
  const apiKey = resolveEnvApiKey(provider);
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS || 12000);
  const defaults = PROVIDER_DEFAULTS[provider];
  return {
    provider: apiKey ? provider : 'demo',
    enabled: Boolean(apiKey && provider !== 'demo'),
    apiKey,
    baseUrl: process.env.LLM_BASE_URL?.trim() || defaults.baseUrl,
    model: process.env.LLM_MODEL?.trim() || defaults.model,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 12000
  };
}

export class HybridAIAdapter {
  private lastFallbackReason: string | null = null;
  private config: AIAdapterConfig;
  private keysByProvider: Partial<Record<AIProviderId, string>> = {};
  private connectionVerified = false;
  private lastTestedAt: string | null = null;
  private db?: DatabaseSync;

  constructor(config?: AIAdapterConfig) {
    this.config = config ? { ...config } : loadAIConfigFromEnv();
    this.db = this.config.db;
    if (this.config.enabled === undefined) {
      this.config.enabled = this.config.provider !== 'demo' && Boolean(this.config.apiKey);
    }
    if (!this.config.baseUrl) {
      this.config.baseUrl = PROVIDER_DEFAULTS[this.config.provider].baseUrl;
    }
    if (!this.config.model) {
      this.config.model = PROVIDER_DEFAULTS[this.config.provider].model;
    }
    if (!config) {
      this.loadPersistedConfig();
    }
  }

  public attachDatabase(db: DatabaseSync): void {
    this.db = db;
  }

  private getConfigFilePath(): string | null {
    if (this.config.persistConfigPath) return this.config.persistConfigPath;
    if (!process.env.DB_PATH && this.config.fetchImpl) return null; // No persistir en unit tests con mocks
    const defaultPath = process.env.VERCEL ? '/tmp/fde-discovery.db' : './data/fde-discovery.db';
    const dbDir = path.dirname(path.resolve(process.env.DB_PATH || defaultPath));
    return path.join(dbDir, '.ai-runtime-config.json');
  }

  private loadPersistedConfig(): void {
    const file = this.getConfigFilePath();
    if (!file || !fs.existsSync(file)) return;
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf-8')) as Partial<AIAdapterConfig> & {
        keysByProvider?: Partial<Record<AIProviderId, string>>;
      };
      if (saved.keysByProvider && typeof saved.keysByProvider === 'object') {
        this.keysByProvider = { ...saved.keysByProvider };
      }
      if (saved.apiKey && saved.provider) {
        this.keysByProvider[saved.provider] = saved.apiKey;
      }
      if (saved.provider && saved.provider in PROVIDER_DEFAULTS) {
        this.config.provider = saved.provider;
        this.config.enabled = Boolean(saved.enabled);
        this.config.baseUrl = saved.baseUrl || PROVIDER_DEFAULTS[saved.provider].baseUrl;
        this.config.model = saved.model || PROVIDER_DEFAULTS[saved.provider].model;
        this.config.apiKey =
          this.keysByProvider[saved.provider] || resolveEnvApiKey(saved.provider);
      }
    } catch {
      // Ignorar archivo corrupto
    }
  }

  public updateConfig(patch: {
    provider: AIProviderId;
    enabled: boolean;
    model?: string;
    baseUrl?: string;
    apiKey?: string;
    clearApiKey?: boolean;
  }): AIProviderStatus {
    const defaults = PROVIDER_DEFAULTS[patch.provider];
    if (patch.clearApiKey && patch.provider !== 'demo') {
      delete this.keysByProvider[patch.provider];
    } else if (patch.apiKey !== undefined && patch.apiKey.trim().length > 0 && patch.provider !== 'demo') {
      this.keysByProvider[patch.provider] = patch.apiKey.trim();
    }

    const nextApiKey =
      patch.provider === 'demo'
        ? undefined
        : this.keysByProvider[patch.provider] || resolveEnvApiKey(patch.provider);

    this.config = {
      ...this.config,
      provider: patch.provider,
      enabled: patch.enabled && patch.provider !== 'demo',
      model: patch.model?.trim() || defaults.model,
      baseUrl: patch.baseUrl?.trim() || defaults.baseUrl,
      apiKey: nextApiKey
    };

    // Al cambiar configuración, debe volver a verificarse antes de declararse LIVE
    this.connectionVerified = false;
    this.lastFallbackReason = null;

    const file = this.getConfigFilePath();
    if (file) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(
        file,
        JSON.stringify(
          {
            provider: this.config.provider,
            enabled: this.config.enabled,
            model: this.config.model,
            baseUrl: this.config.baseUrl,
            keysByProvider: this.keysByProvider
          },
          null,
          2
        ),
        'utf-8'
      );
    }

    return this.getStatus();
  }

  public getStatus(): AIProviderStatus {
    const effectiveKey =
      this.config.provider === 'demo'
        ? undefined
        : this.keysByProvider[this.config.provider] ||
          this.config.apiKey ||
          resolveEnvApiKey(this.config.provider);
    const hasApiKey = Boolean(effectiveKey);
    const isEnabled = Boolean(this.config.enabled) && this.config.provider !== 'demo';
    let mode: 'demo' | 'live' | 'fallback' = 'demo';
    if (isEnabled && hasApiKey) {
      if (this.lastFallbackReason) {
        mode = 'fallback';
      } else if (this.connectionVerified) {
        mode = 'live';
      }
    }

    const configuredProviders = (['gemini', 'groq', 'grok', 'openrouter', 'openai_compatible'] as AIProviderId[]).filter(
      (p) => Boolean(this.keysByProvider[p] || resolveEnvApiKey(p))
    );

    return {
      mode,
      enabled: isEnabled,
      provider: this.config.provider,
      providerName: PROVIDER_DEFAULTS[this.config.provider].name,
      model: this.config.model || PROVIDER_DEFAULTS[this.config.provider].model,
      baseUrl: this.config.baseUrl || PROVIDER_DEFAULTS[this.config.provider].baseUrl,
      hasApiKey,
      configuredProviders,
      connectionVerified: this.connectionVerified,
      lastTestedAt: this.lastTestedAt,
      fallbackActive: Boolean(this.lastFallbackReason),
      lastFallbackReason: this.lastFallbackReason
    };
  }

  public isLiveReady(): boolean {
    const st = this.getStatus();
    return st.enabled && st.hasApiKey && st.connectionVerified;
  }

  private logOperation(entry: Omit<AIOperationLog, 'id' | 'createdAt'>): void {
    if (!this.db) return;
    try {
      this.db
        .prepare(
          `INSERT INTO ai_operation_logs (
            id, case_id, operation_type, provider, model, mode_used,
            duration_ms, tokens_total, status, error_message, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          crypto.randomUUID(),
          entry.caseId,
          entry.operationType,
          entry.provider,
          entry.model,
          entry.modeUsed,
          entry.durationMs,
          entry.tokensTotal,
          entry.status,
          entry.errorMessage,
          new Date().toISOString()
        );
    } catch {
      // No romper flujo si falla log
    }
  }

  public listLogs(limit = 40): AIOperationLog[] {
    if (!this.db) return [];
    const rows = this.db
      .prepare('SELECT * FROM ai_operation_logs ORDER BY created_at DESC LIMIT ?')
      .all(limit) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      caseId: r.case_id ? String(r.case_id) : null,
      operationType: String(r.operation_type),
      provider: String(r.provider),
      model: String(r.model),
      modeUsed: r.mode_used as AIOperationLog['modeUsed'],
      durationMs: Number(r.duration_ms),
      tokensTotal: r.tokens_total !== null && r.tokens_total !== undefined ? Number(r.tokens_total) : null,
      status: r.status as AIOperationLog['status'],
      errorMessage: r.error_message ? String(r.error_message) : null,
      createdAt: String(r.created_at)
    }));
  }

  private async invokeStructuredJson<T>(
    operationType: string,
    caseId: string | null,
    systemPrompt: string,
    userPayload: unknown,
    schema: z.ZodType<T>
  ): Promise<{ ok: true; data: T; tokensTotal: number | null; durationMs: number } | { ok: false; error: string; durationMs: number }> {
    const apiKey =
      this.keysByProvider[this.config.provider] ||
      this.config.apiKey ||
      resolveEnvApiKey(this.config.provider);
    if (!this.config.enabled || this.config.provider === 'demo' || !apiKey) {
      return { ok: false, error: 'Modo IA desactivado o sin API Key', durationMs: 0 };
    }

    const fetchFn = this.config.fetchImpl || fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    const start = Date.now();
    const model = this.config.model || PROVIDER_DEFAULTS[this.config.provider].model;
    const baseUrl = this.config.baseUrl || PROVIDER_DEFAULTS[this.config.provider].baseUrl;

    try {
      const isGemini = this.config.provider === 'gemini';
      const url = isGemini
        ? `${baseUrl}/v1beta/models/${model}:generateContent`
        : `${baseUrl}/chat/completions`;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (isGemini) {
        headers['x-goog-api-key'] = apiKey;
      } else {
        headers.Authorization = `Bearer ${apiKey}`;
      }

      const body = isGemini
        ? JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ parts: [{ text: JSON.stringify(userPayload) }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json'
            }
          })
        : JSON.stringify({
            model,
            temperature: 0.1,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: JSON.stringify(userPayload) }
            ]
          });

      const response = await (async () => {
        let res = await fetchFn(url, {
          method: 'POST',
          headers,
          body,
          signal: controller.signal
        });
        if (res.status === 503 || res.status === 429) {
          await new Promise((r) => setTimeout(r, 1200));
          res = await fetchFn(url, {
            method: 'POST',
            headers,
            body,
            signal: controller.signal
          });
        }
        return res;
      })();

      const durationMs = Date.now() - start;
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status} del proveedor LLM ${errText.slice(0, 140)}`);
      }

      const rawJson = (await response.json()) as Record<string, unknown>;
      const { textContent, tokensTotal } = this.extractContentAndTokens(rawJson);
      const cleaned = textContent.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsedJson = JSON.parse(cleaned);
      const validated = schema.parse(parsedJson);

      this.connectionVerified = true;
      this.lastFallbackReason = null;
      this.logOperation({
        caseId,
        operationType,
        provider: this.config.provider,
        model,
        modeUsed: 'live',
        durationMs,
        tokensTotal,
        status: 'success',
        errorMessage: null
      });

      return { ok: true, data: validated, tokensTotal, durationMs };
    } catch (err) {
      const durationMs = Date.now() - start;
      const reason =
        err instanceof Error && err.name === 'AbortError'
          ? `Timeout tras ${this.config.timeoutMs} ms al consultar proveedor IA`
          : err instanceof Error
            ? `Error o respuesta inválida del proveedor IA: ${err.message}`
            : 'Error desconocido del proveedor IA';

      this.lastFallbackReason = reason;
      this.logOperation({
        caseId,
        operationType,
        provider: this.config.provider,
        model,
        modeUsed: 'fallback',
        durationMs,
        tokensTotal: null,
        status: 'fallback',
        errorMessage: reason
      });
      return { ok: false, error: reason, durationMs };
    } finally {
      clearTimeout(timer);
    }
  }

  public async testConnection(): Promise<{
    ok: boolean;
    status: AIProviderStatus;
    durationMs: number;
    tokensTotal: number | null;
    error: string | null;
  }> {
    const PingSchema = z.object({ ok: z.boolean() });
    const res = await this.invokeStructuredJson(
      'CONNECTION_TEST',
      null,
      'Eres un verificador de conectividad. Responde únicamente JSON {"ok": true}.',
      { ping: true },
      PingSchema
    );
    this.lastTestedAt = new Date().toISOString();
    if (res.ok) {
      this.connectionVerified = true;
      this.lastFallbackReason = null;
      return {
        ok: true,
        status: this.getStatus(),
        durationMs: res.durationMs,
        tokensTotal: res.tokensTotal,
        error: null
      };
    }
    this.connectionVerified = false;
    return {
      ok: false,
      status: this.getStatus(),
      durationMs: res.durationMs,
      tokensTotal: null,
      error: res.error
    };
  }

  public async analyzeXyWithAI(
    caseId: string,
    requirementRaw: string,
    businessGoal: string,
    context: SapContext
  ) {
    return this.invokeStructuredJson(
      'XY_INTERPRETATION',
      caseId,
      'Eres un arquitecto SAP HCM/SuccessFactors. Separa problema real (X) de solución propuesta (Y). Nota: PTP en SAP es Point-to-Point Replication (nunca Paychex). Nunca inventes transacciones ni notas SAP. Devuelve JSON exacto: {"xProblem":"Por confirmar: ...","yProposedSolution":"...","hypotheses":["..."],"inferences":["..."],"openQuestions":["..."]}.',
      { requirementRaw, businessGoal, sapContext: context },
      AIXyInterpretationSchema
    );
  }

  public async generateQuestionsWithAI(
    caseRecord: CaseRecord,
    previousAnswers: InterviewAnswer[]
  ): Promise<{ ok: true; questions: InterviewQuestion[] } | { ok: false; error: string }> {
    const res = await this.invokeStructuredJson(
      'ADAPTIVE_INTERVIEW',
      caseRecord.id,
      'Eres un consultor senior SAP Discovery. Genera 2 o 3 preguntas dinámicas adaptadas al requerimiento, contexto y respuestas ya recibidas (NO repitas preguntas ya respondidas). Devuelve JSON exacto: {"questions":[{"id":"Q-AI-01","layer":"objective"|"legal_constraints"|"sap_config"|"integration_impact","layerLabel":"...","text":"...","rationale":"...","options":[{"id":"opt1","label":"...","description":"..."},{"id":"opt2","label":"...","description":"..."}]}]}.',
      {
        requirementRaw: caseRecord.requirementRaw,
        businessGoal: caseRecord.businessGoal,
        xProblem: caseRecord.xyAnalysis.xProblem,
        sapContext: caseRecord.context,
        previousAnswers: previousAnswers.map((a) => ({
          questionId: a.questionId,
          questionText: a.questionText,
          answerValue: a.answerValue
        }))
      },
      AIQuestionsSchema
    );
    if (!res.ok) return res;
    return {
      ok: true,
      questions: res.data.questions.map((q) => ({
        ...q,
        allowUnknown: true,
        allowNotApplicable: true
      }))
    };
  }

  public async generateAlternativesAndImpactWithAI(
    caseRecord: CaseRecord,
    answers: InterviewAnswer[],
    matchedKnowledge: KnowledgeCatalogItem[]
  ) {
    return this.invokeStructuredJson(
      'ALTERNATIVES_AND_IMPACT',
      caseRecord.id,
      'Eres un arquitecto SAP Fit-to-Standard. Genera exactamente 3 alternativas (ALT-001 standard_config recomendada=true, ALT-002 process_redesign recomendada=false, ALT-003 extension_z recomendada=false) y análisis de impacto. Devuelve JSON exacto: {"alternatives":[{"code":"ALT-001","category":"standard_config","title":"...","summary":"...","pros":["..."],"cons":["..."],"risks":["..."],"impactLevel":"low"|"medium"|"high"|"critical","effortQualitative":"Bajo-Medio","prerequisites":["..."],"assumptions":["..."],"rationale":"...","isRecommended":true}],"impact":{"functionalDependencies":["..."],"ecEcpIntegration":"...","payrollImpact":"...","retroactivityImpact":"...","countryCompliance":"...","specialistReviewsRequired":["..."]}}.',
      {
        requirementRaw: caseRecord.requirementRaw,
        businessGoal: caseRecord.businessGoal,
        xy: caseRecord.xyAnalysis,
        sapContext: caseRecord.context,
        answers: answers.map((a) => ({ q: a.questionText, a: a.answerValue })),
        catalogEvidence: matchedKnowledge.map((k) => ({
          code: k.code,
          title: k.title,
          verification: k.verificationStatus,
          objects: k.imgObjects
        }))
      },
      AIAlternativesImpactSchema
    );
  }

  public async generateSpecAndUatWithAI(
    caseRecord: CaseRecord,
    findings: Finding[],
    alternatives: Alternative[],
    impact: ImpactAnalysis,
    activeApproval: ReviewRecord
  ): Promise<
    | { ok: true; spec: FunctionalSpec; scenarios: UatScenario[] }
    | { ok: false; error: string }
  > {
    const selectedAlt = alternatives.find((a) => a.isRecommended) || alternatives[0];
    const res = await this.invokeStructuredJson(
      'SPEC_AND_UAT_GENERATION',
      caseRecord.id,
      'Eres un arquitecto funcional SAP. Devuelve únicamente JSON exacto con strings planos en los arrays: {"functionalRules":["regla 1","regla 2"],"exceptionsAndControls":["control 1"],"scenarios":[{"code":"UAT-001","scenarioType":"positive","title":"...","preconditions":"...","steps":["paso 1","paso 2"],"expectedResult":"..."},{"code":"UAT-002","scenarioType":"negative","title":"...","preconditions":"...","steps":["paso 1","paso 2"],"expectedResult":"..."},{"code":"UAT-003","scenarioType":"exception","title":"...","preconditions":"...","steps":["paso 1","paso 2"],"expectedResult":"..."}]}.',
      {
        caseCode: caseRecord.code,
        requirementRaw: caseRecord.requirementRaw,
        businessGoal: caseRecord.businessGoal,
        xProblem: caseRecord.xyAnalysis.xProblem,
        sapContext: caseRecord.context,
        selectedAlternative: selectedAlt,
        findings: findings.slice(0, 6).map((f) => ({ code: f.code, kind: f.kind, title: f.title })),
        impact
      },
      AISpecUatSchema
    );

    if (!res.ok) return res;

    const now = new Date().toISOString();
    const mainFindingCode = findings[0]?.code || 'FND-001';
    const scenarios: UatScenario[] = res.data.scenarios.map((s, idx) => ({
      id: crypto.randomUUID(),
      caseId: caseRecord.id,
      code: s.code || `UAT-${String(idx + 1).padStart(3, '0')}`,
      traceReqId: caseRecord.code,
      traceAltId: selectedAlt.code,
      traceFindingId: mainFindingCode,
      title: s.title,
      scenarioType: s.scenarioType,
      preconditions: s.preconditions,
      steps: s.steps,
      expectedResult: s.expectedResult,
      generatedAt: now
    }));

    const spec: FunctionalSpec = {
      caseCode: caseRecord.code,
      title: `Especificación Funcional (IA Verificada) — ${caseRecord.title}`,
      approvedAt: activeApproval.createdAt,
      approvedBy: activeApproval.reviewerName,
      businessNeed: caseRecord.xyAnalysis.xProblem,
      selectedAlternative: selectedAlt,
      scopeAndContext: caseRecord.context,
      impactSummary: impact,
      traceabilityMatrix: [
        {
          reqId: caseRecord.code,
          findingCodes: findings.slice(0, 5).map((f) => f.code),
          evidenceCodes: selectedAlt.evidenceCodes,
          altCode: selectedAlt.code,
          uatCodes: scenarios.map((u) => u.code)
        }
      ],
      functionalRules: res.data.functionalRules,
      exceptionsAndControls: res.data.exceptionsAndControls
    };

    return { ok: true, spec, scenarios };
  }

  public async enrichCase(caseRecord: CaseRecord): Promise<AIAdapterOutcome> {
    const isLiveConfigured =
      Boolean(this.config.enabled) &&
      this.config.provider !== 'demo' &&
      Boolean(
        this.keysByProvider[this.config.provider] ||
          this.config.apiKey ||
          resolveEnvApiKey(this.config.provider)
      );

    if (!isLiveConfigured) {
      this.logOperation({
        caseId: caseRecord.id,
        operationType: 'CASE_ENRICHMENT',
        provider: 'demo',
        model: 'deterministic-v2',
        modeUsed: 'demo',
        durationMs: 1,
        tokensTotal: null,
        status: 'success',
        errorMessage: null
      });
      return {
        usedMode: 'demo',
        providerName: 'Motor Determinístico DEMO (Sin credenciales)',
        fallbackTriggered: false,
        fallbackReason: null,
        enrichment: this.buildDeterministicFallback(caseRecord)
      };
    }

    const res = await this.invokeStructuredJson(
      'CASE_ENRICHMENT',
      caseRecord.id,
      'Eres un consultor funcional SAP. Devuelve únicamente JSON válido con keys: suggestedQuestions (array), executiveSummary (string), additionalRisks (array).',
      {
        module: caseRecord.context.module,
        product: caseRecord.context.product,
        release: caseRecord.context.release,
        requirementSummary: caseRecord.requirementRaw.slice(0, 500)
      },
      AIEnrichmentSchema
    );

    if (!res.ok) {
      return {
        usedMode: 'demo',
        providerName: 'Motor Determinístico DEMO (Fallback activo)',
        fallbackTriggered: true,
        fallbackReason: res.error,
        enrichment: this.buildDeterministicFallback(caseRecord)
      };
    }

    return {
      usedMode: 'live',
      providerName: this.config.provider,
      fallbackTriggered: false,
      fallbackReason: null,
      enrichment: res.data
    };
  }

  private extractContentAndTokens(raw: Record<string, unknown>): {
    textContent: string;
    tokensTotal: number | null;
  } {
    if (this.config.provider === 'gemini') {
      const candidates = raw.candidates as
        | Array<{ content?: { parts?: Array<{ text?: string }> } }>
        | undefined;
      const text = candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Respuesta Gemini sin texto JSON');
      const usage = raw.usageMetadata as { totalTokenCount?: number } | undefined;
      return {
        textContent: text,
        tokensTotal: typeof usage?.totalTokenCount === 'number' ? usage.totalTokenCount : null
      };
    }
    const choices = raw.choices as Array<{ message?: { content?: string } }> | undefined;
    const text = choices?.[0]?.message?.content;
    if (!text) throw new Error('Respuesta OpenAI-compatible sin contenido');
    const usage = raw.usage as { total_tokens?: number } | undefined;
    return {
      textContent: text,
      tokensTotal: typeof usage?.total_tokens === 'number' ? usage.total_tokens : null
    };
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
