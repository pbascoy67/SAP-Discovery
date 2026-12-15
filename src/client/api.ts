import type {
  AIOperationLog,
  AIProviderId,
  AIProviderStatus,
  AnswerType,
  AuditLayer,
  CaseDetailResponse,
  CaseRecord,
  KnowledgeCatalogItem,
  SapContext
} from '../shared/types.js';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(options?.headers || {}) },
    ...options
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `Error HTTP ${res.status}` }));
    throw new Error(errBody.error || `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStatus: () =>
    request<{
      appVersion: string;
      ai: AIProviderStatus;
    }>('/api/status'),

  listCases: (params?: {
    search?: string;
    status?: string;
    module?: string;
    includeArchived?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.module) qs.set('module', params.module);
    if (params?.includeArchived) qs.set('includeArchived', 'true');
    return request<{ cases: CaseRecord[] }>(`/api/cases?${qs.toString()}`);
  },

  getCaseDetail: (id: string) => request<CaseDetailResponse>(`/api/cases/${id}`),

  createCase: (payload: {
    title: string;
    requirementRaw: string;
    businessGoal?: string;
    context: SapContext;
  }) =>
    request<CaseDetailResponse>('/api/cases', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateCase: (
    id: string,
    payload: {
      title?: string;
      requirementRaw?: string;
      businessGoal?: string;
      xyAnalysis?: { xProblem?: string; yProposedSolution?: string };
      context?: Partial<SapContext>;
    }
  ) =>
    request<CaseDetailResponse>(`/api/cases/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  archiveCase: (id: string) =>
    request<{ caseRecord: CaseRecord }>(`/api/cases/${id}/archive`, { method: 'POST' }),

  reopenCase: (id: string) =>
    request<{ caseRecord: CaseRecord }>(`/api/cases/${id}/reopen`, { method: 'POST' }),

  saveAnswer: (
    id: string,
    payload: {
      questionId: string;
      questionText: string;
      layer: AuditLayer;
      answerType: AnswerType;
      answerValue: string;
      clarification?: string;
      isFact?: boolean;
    }
  ) =>
    request<CaseDetailResponse>(`/api/cases/${id}/answers`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  selectAlternative: (id: string, altCode: string, exceptionJustification?: string) =>
    request<CaseDetailResponse>(`/api/cases/${id}/alternatives/select`, {
      method: 'POST',
      body: JSON.stringify({ altCode, exceptionJustification })
    }),

  submitReview: (
    id: string,
    payload: {
      reviewerName: string;
      decision: 'approved' | 'rejected' | 'changes_requested';
      comments: string;
    }
  ) =>
    request<CaseDetailResponse>(`/api/cases/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  enrichWithAi: (id: string) =>
    request<{
      usedMode: 'demo' | 'live';
      providerName: string;
      fallbackTriggered: boolean;
      fallbackReason: string | null;
      enrichment: {
        suggestedQuestions: string[];
        executiveSummary: string;
        additionalRisks: string[];
      };
    }>(`/api/cases/${id}/ai-enrich`, { method: 'POST' }),

  listKnowledge: (search?: string, module?: string) => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (module) qs.set('module', module);
    return request<{ items: KnowledgeCatalogItem[] }>(`/api/knowledge?${qs.toString()}`);
  },

  restoreDemo: () =>
    request<{ message: string; restoredCount: number }>('/api/demo/restore', {
      method: 'POST'
    }),

  getAiConfig: () => request<{ status: AIProviderStatus }>('/api/ai/config'),

  saveAiConfig: (payload: {
    provider: AIProviderId;
    enabled: boolean;
    model?: string;
    baseUrl?: string;
    apiKey?: string;
    clearApiKey?: boolean;
  }) =>
    request<{ status: AIProviderStatus }>('/api/ai/config', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  testAiConnection: () =>
    request<{
      ok: boolean;
      status: AIProviderStatus;
      durationMs: number;
      tokensTotal: number | null;
      error: string | null;
    }>('/api/ai/test', { method: 'POST' }),

  getAiLogs: () => request<{ logs: AIOperationLog[] }>('/api/ai/logs'),

  runAiDiscovery: (caseId: string) =>
    request<{
      detail: CaseDetailResponse;
      usedLiveAI: boolean;
      stepsExecuted: string[];
      fallbackReason: string | null;
    }>(`/api/cases/${caseId}/ai-discovery`, { method: 'POST' }),

  renderCustomTemplate: (caseId: string, templateContent?: string, exclusions?: string) =>
    request<{ renderedDocument: string }>(`/api/cases/${caseId}/export/custom-template`, {
      method: 'POST',
      body: JSON.stringify({ templateContent, exclusions })
    }),

  downloadFunctionalSpecDocx: async (caseId: string, caseCode: string, exclusions?: string) => {
    const res = await fetch(`/api/cases/${caseId}/export/docx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exclusions })
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error((errBody as { error?: string }).error || `Error HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FS-${caseCode}_Especificacion_Funcional.docx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  restoreBackup: (payload: unknown) =>
    request<{ message: string; restoredCases?: number }>('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};
