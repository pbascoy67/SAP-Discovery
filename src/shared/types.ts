export type CaseStatus =
  | 'draft'
  | 'in_discovery'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type SapModule =
  | 'SAP_HCM_PT'
  | 'SAP_HCM_PY'
  | 'SF_EC'
  | 'SF_ECP'
  | 'SF_TIME_OFF'
  | 'SF_TIME_TRACKING'
  | 'SAP_FI'
  | 'SAP_CO'
  | 'SAP_MM'
  | 'SAP_SD'
  | 'SAP_OTHER';

export type VerificationStatus = 'verified' | 'inferred' | 'unverified';

export type AnswerType = 'option' | 'custom' | 'unknown' | 'not_applicable';

export type AuditLayer =
  | 'objective'
  | 'legal_constraints'
  | 'sap_config'
  | 'integration_impact';

export interface XyAnalysis {
  xProblem: string;
  xConfirmed?: boolean;
  yProposedSolution: string;
  detectedDomain?: string;
  secondaryDomains?: string[];
  isOutOfDomain?: boolean;
  evidence: string[];
  hypotheses: string[];
  inferences?: string[];
  openQuestions: string[];
  isVague: boolean;
  validationWarnings: string[];
}

export interface SapContext {
  module: SapModule;
  product: string;
  release: string;
  country: string;
  process: string;
  knownConfig: string;
  scope: string;
  stakeholders: string;
  constraints: string;
  unknowns: string[];
}

export interface InterviewOption {
  id: string;
  label: string;
  description: string;
  impliesFact?: string;
}

export interface InterviewQuestion {
  id: string;
  layer: AuditLayer;
  layerLabel: string;
  text: string;
  rationale: string;
  options: InterviewOption[];
  allowUnknown: boolean;
  allowNotApplicable: boolean;
  dependsOn?: {
    questionId: string;
    expectedValues?: string[];
  };
}

export interface InterviewAnswer {
  id: string;
  caseId: string;
  questionId: string;
  questionText: string;
  layer: AuditLayer;
  answerType: AnswerType;
  answerValue: string;
  clarification: string;
  isFact: boolean;
  updatedAt: string;
}

export type FindingKind =
  | 'fact'
  | 'hypothesis'
  | 'inference'
  | 'pending_info'
  | 'contradiction'
  | 'assumption'
  | 'risk';

export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';

export interface Finding {
  id: string;
  caseId: string;
  code: string;
  kind: FindingKind;
  title: string;
  description: string;
  sourceRef: string;
  severity: SeverityLevel;
  createdAt: string;
}

export interface KnowledgeCatalogItem {
  id: string;
  code: string;
  module: SapModule;
  product: string;
  releaseRange: string;
  country: string;
  topic: string;
  title: string;
  standardCapability: string;
  imgObjects: string[];
  verificationStatus: VerificationStatus;
  sourceTitle: string;
  sourceUrl: string;
  catalogVersion: string;
  reviewedAt: string;
}

export type AlternativeCategory = 'standard_config' | 'extension_z' | 'process_redesign';

export interface Alternative {
  id: string;
  caseId: string;
  code: string;
  category: AlternativeCategory;
  title: string;
  summary: string;
  pros: string[];
  cons: string[];
  risks: string[];
  impactLevel: SeverityLevel;
  effortQualitative: string;
  prerequisites: string[];
  assumptions: string[];
  rationale: string;
  isRecommended: boolean;
  exceptionJustification: string;
  evidenceCodes: string[];
}

export interface ImpactAnalysis {
  functionalDependencies: string[];
  ecEcpIntegration: string;
  payrollImpact: string;
  retroactivityImpact: string;
  countryCompliance: string;
  specialistReviewsRequired: string[];
  normativeDisclaimer: string;
}

export interface ReadinessCriterion {
  id: string;
  label: string;
  passed: boolean;
  weight: number;
  isCritical: boolean;
  detail: string;
}

export interface ReadinessReport {
  ruleVersion: string;
  score: number;
  status: 'blocked' | 'ready_with_warnings' | 'ready';
  canApprove: boolean;
  criticalBlockers: string[];
  missingItems: string[];
  criteria: ReadinessCriterion[];
}

export interface ReviewRecord {
  id: string;
  caseId: string;
  reviewerName: string;
  decision: 'approved' | 'rejected' | 'changes_requested';
  comments: string;
  materialHashAtReview: string;
  isInvalidated: boolean;
  invalidationReason: string;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  caseId: string;
  eventType: string;
  actor: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface UatScenario {
  id: string;
  caseId: string;
  code: string;
  traceReqId: string;
  traceAltId: string;
  traceFindingId: string;
  title: string;
  scenarioType: 'positive' | 'negative' | 'exception';
  preconditions: string;
  steps: string[];
  expectedResult: string;
  generatedAt: string;
}

export interface FunctionalSpec {
  caseCode: string;
  title: string;
  approvedAt: string;
  approvedBy: string;
  businessNeed: string;
  selectedAlternative: Alternative;
  scopeAndContext: SapContext;
  impactSummary: ImpactAnalysis;
  traceabilityMatrix: Array<{
    reqId: string;
    findingCodes: string[];
    evidenceCodes: string[];
    altCode: string;
    uatCodes: string[];
  }>;
  functionalRules: string[];
  exceptionsAndControls: string[];
}

export interface CaseRecord {
  id: string;
  code: string;
  title: string;
  status: CaseStatus;
  isDemo: boolean;
  requirementRaw: string;
  businessGoal: string;
  xyAnalysis: XyAnalysis;
  context: SapContext;
  materialHash: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface CaseDetailResponse {
  caseRecord: CaseRecord;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  findings: Finding[];
  matchedKnowledge: KnowledgeCatalogItem[];
  alternatives: Alternative[];
  impact: ImpactAnalysis;
  readiness: ReadinessReport;
  reviews: ReviewRecord[];
  auditEvents: AuditEvent[];
  uatScenarios: UatScenario[];
  functionalSpec: FunctionalSpec | null;
  specUnlocked: boolean;
}

export type AIProviderId =
  | 'demo'
  | 'gemini'
  | 'groq'
  | 'grok'
  | 'openrouter'
  | 'openai_compatible';

export interface AIProviderStatus {
  mode: 'demo' | 'live' | 'fallback';
  enabled: boolean;
  provider: AIProviderId;
  providerName: string;
  model: string;
  baseUrl: string;
  hasApiKey: boolean;
  configuredProviders: AIProviderId[];
  connectionVerified: boolean;
  lastTestedAt: string | null;
  fallbackActive: boolean;
  lastFallbackReason: string | null;
}

export interface AIOperationLog {
  id: string;
  caseId: string | null;
  operationType: string;
  provider: string;
  model: string;
  modeUsed: 'demo' | 'live' | 'fallback';
  durationMs: number;
  tokensTotal: number | null;
  status: 'success' | 'fallback' | 'error';
  errorMessage: string | null;
  createdAt: string;
}
