import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  Alternative,
  AnswerType,
  AuditEvent,
  AuditLayer,
  CaseDetailResponse,
  CaseRecord,
  CaseStatus,
  Finding,
  FunctionalSpec,
  InterviewAnswer,
  KnowledgeCatalogItem,
  ReviewRecord,
  SapContext,
  UatScenario,
  XyAnalysis
} from '../../shared/types.js';
import type { HybridAIAdapter } from '../ai/aiAdapter.js';
import { DEMO_CASE_SEEDS } from '../data/demoCases.js';
import { INITIAL_KNOWLEDGE_CATALOG } from '../data/knowledgeCatalog.js';
import {
  analyzeImpact,
  buildAdaptiveQuestions,
  computeMaterialHash,
  detectFindingsAndContradictions,
  evaluateReadiness,
  extractExplicitUnknowns,
  generateAlternatives,
  generateUatAndSpec,
  matchKnowledgeCatalog,
  validateAndAnalyzeXy
} from '../engine/discoveryEngine.js';

export function seedInitialData(db: DatabaseSync): void {
  const insertKb = db.prepare(`
    INSERT OR IGNORE INTO knowledge_catalog (
      id, code, module, product, release_range, country, topic, title,
      standard_capability, img_objects_json, verification_status,
      source_title, source_url, catalog_version, reviewed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const item of INITIAL_KNOWLEDGE_CATALOG) {
    insertKb.run(
      item.id,
      item.code,
      item.module,
      item.product,
      item.releaseRange,
      item.country,
      item.topic,
      item.title,
      item.standardCapability,
      JSON.stringify(item.imgObjects),
      item.verificationStatus,
      item.sourceTitle,
      item.sourceUrl,
      item.catalogVersion,
      item.reviewedAt
    );
  }

  const caseCount = db.prepare('SELECT COUNT(*) as c FROM cases').get() as { c: number };
  if (caseCount.c === 0) {
    restoreDemoCases(db);
  }
}

export function restoreDemoCases(db: DatabaseSync): { restoredCount: number } {
  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare('DELETE FROM cases WHERE is_demo = 1').run();
    for (const seed of DEMO_CASE_SEEDS) {
      createCaseInternal(db, {
        code: seed.code,
        title: seed.title,
        requirementRaw: seed.requirementRaw,
        businessGoal: seed.businessGoal,
        context: seed.context,
        isDemo: true,
        actor: 'Sistema (Seed Demo)'
      });
    }
    db.exec('COMMIT');
    return { restoredCount: DEMO_CASE_SEEDS.length };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function listKnowledgeCatalog(
  db: DatabaseSync,
  filters?: { search?: string; module?: string; verification?: string }
): KnowledgeCatalogItem[] {
  const rows = db.prepare('SELECT * FROM knowledge_catalog ORDER BY code ASC').all() as Array<
    Record<string, unknown>
  >;
  return rows
    .map(mapKnowledgeRow)
    .filter((item) => {
      if (filters?.module && filters.module !== 'ALL' && item.module !== filters.module) {
        return false;
      }
      if (
        filters?.verification &&
        filters.verification !== 'ALL' &&
        item.verificationStatus !== filters.verification
      ) {
        return false;
      }
      if (filters?.search?.trim()) {
        const q = filters.search.trim().toLowerCase();
        const hay = `${item.code} ${item.title} ${item.topic} ${item.standardCapability} ${item.imgObjects.join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
}

export function listCases(
  db: DatabaseSync,
  filters?: { search?: string; status?: string; module?: string; includeArchived?: boolean }
): CaseRecord[] {
  const rows = db.prepare('SELECT * FROM cases ORDER BY updated_at DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows
    .map(mapCaseRow)
    .filter((c) => {
      if (!filters?.includeArchived && c.status === 'archived') return false;
      if (filters?.status && filters.status !== 'ALL' && c.status !== filters.status) return false;
      if (filters?.module && filters.module !== 'ALL' && c.context.module !== filters.module) {
        return false;
      }
      if (filters?.search?.trim()) {
        const q = filters.search.trim().toLowerCase();
        const hay = `${c.code} ${c.title} ${c.requirementRaw} ${c.context.product} ${c.context.country}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
}

export function createCase(
  db: DatabaseSync,
  input: {
    title: string;
    requirementRaw: string;
    businessGoal?: string;
    context: SapContext;
    isDemo?: boolean;
  }
): CaseDetailResponse {
  const maxRow = db
    .prepare("SELECT code FROM cases WHERE code LIKE 'REQ-%' ORDER BY code DESC LIMIT 1")
    .get() as { code?: string } | undefined;
  let nextNum = 1;
  if (maxRow?.code) {
    const parsed = Number.parseInt(maxRow.code.replace('REQ-', ''), 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  const code = `REQ-${String(nextNum).padStart(3, '0')}`;
  const id = createCaseInternal(db, {
    code,
    title: input.title,
    requirementRaw: input.requirementRaw,
    businessGoal: input.businessGoal || '',
    context: input.context,
    isDemo: Boolean(input.isDemo),
    actor: 'Consultor'
  });
  return getCaseDetail(db, id)!;
}

function createCaseInternal(
  db: DatabaseSync,
  input: {
    code: string;
    title: string;
    requirementRaw: string;
    businessGoal: string;
    context: SapContext;
    isDemo: boolean;
    actor: string;
  }
): string {
  const id = input.isDemo ? `demo-${input.code.toLowerCase()}` : crypto.randomUUID();
  const now = new Date().toISOString();
  const xyAnalysis = validateAndAnalyzeXy(input.requirementRaw, input.businessGoal);
  const context: SapContext = {
    ...input.context,
    unknowns: extractExplicitUnknowns(input.context, [])
  };

  const tempRecord: CaseRecord = {
    id,
    code: input.code,
    title: input.title.trim(),
    status: 'in_discovery',
    isDemo: input.isDemo,
    requirementRaw: input.requirementRaw.trim(),
    businessGoal: input.businessGoal.trim(),
    xyAnalysis,
    context,
    materialHash: '',
    createdAt: now,
    updatedAt: now,
    archivedAt: null
  };

  const catalog = listKnowledgeCatalog(db);
  const matchedKb = matchKnowledgeCatalog(tempRecord, catalog);
  const alternatives = generateAlternatives(tempRecord, matchedKb, []);
  const findings = detectFindingsAndContradictions(tempRecord, []);
  const materialHash = computeMaterialHash(tempRecord, [], alternatives);

  db.prepare(`
    INSERT INTO cases (
      id, code, title, status, is_demo, requirement_raw, business_goal,
      xy_analysis_json, context_json, material_hash, created_at, updated_at, archived_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
  `).run(
    id,
    tempRecord.code,
    tempRecord.title,
    tempRecord.status,
    tempRecord.isDemo ? 1 : 0,
    tempRecord.requirementRaw,
    tempRecord.businessGoal,
    JSON.stringify(xyAnalysis),
    JSON.stringify(context),
    materialHash,
    now,
    now
  );

  replaceFindings(db, id, findings);
  replaceAlternatives(db, id, alternatives);
  logAuditEvent(db, id, 'CASE_CREATED', input.actor, {
    code: tempRecord.code,
    isDemo: tempRecord.isDemo
  });

  return id;
}

export function getCaseDetail(db: DatabaseSync, caseId: string): CaseDetailResponse | null {
  const row = db.prepare('SELECT * FROM cases WHERE id = ? OR code = ?').get(caseId, caseId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;

  const caseRecord = mapCaseRow(row);
  const answers = getAnswers(db, caseRecord.id);
  const aiState = getCaseAiState(db, caseRecord.id);
  const baseQuestions = buildAdaptiveQuestions(caseRecord, answers);
  const questions = mergeQuestions(baseQuestions, aiState?.dynamicQuestions || []);
  const findings = getFindings(db, caseRecord.id);
  const catalog = listKnowledgeCatalog(db);
  const matchedKnowledge = matchKnowledgeCatalog(caseRecord, catalog);
  const alternatives = getAlternatives(db, caseRecord.id);
  const impact = aiState?.aiImpact || analyzeImpact(caseRecord, answers);
  const readiness = evaluateReadiness(caseRecord, answers, findings, alternatives);
  const reviews = getReviews(db, caseRecord.id);
  const auditEvents = getAuditEvents(db, caseRecord.id);
  const uatScenarios = getUatScenarios(db, caseRecord.id);

  const activeApproval = reviews.find(
    (r) =>
      r.decision === 'approved' &&
      !r.isInvalidated &&
      r.materialHashAtReview === caseRecord.materialHash
  );

  const specUnlocked = Boolean(activeApproval) && caseRecord.status === 'approved';
  const functionalSpec: FunctionalSpec | null =
    specUnlocked && activeApproval
      ? aiState?.aiSpec ||
        generateUatAndSpec(caseRecord, findings, alternatives, impact, activeApproval).spec
      : null;

  return {
    caseRecord,
    questions,
    answers,
    findings,
    matchedKnowledge,
    alternatives,
    impact,
    readiness,
    reviews,
    auditEvents,
    uatScenarios: specUnlocked ? uatScenarios : [],
    functionalSpec,
    specUnlocked
  };
}

export function updateCase(
  db: DatabaseSync,
  caseId: string,
  patch: {
    title?: string;
    requirementRaw?: string;
    businessGoal?: string;
    xyAnalysis?: Partial<XyAnalysis>;
    context?: Partial<SapContext>;
  }
): CaseDetailResponse | null {
  const existing = getCaseDetail(db, caseId);
  if (!existing) return null;

  const prev = existing.caseRecord;
  const nextReq = patch.requirementRaw !== undefined ? patch.requirementRaw : prev.requirementRaw;
  const nextGoal = patch.businessGoal !== undefined ? patch.businessGoal : prev.businessGoal;
  const nextContext: SapContext = {
    ...prev.context,
    ...(patch.context || {}),
    unknowns: []
  };
  const nextAnswers = existing.answers;
  nextContext.unknowns = extractExplicitUnknowns(nextContext, nextAnswers);

  const recomputedXy = validateAndAnalyzeXy(nextReq, nextGoal, {
    ...prev.xyAnalysis,
    ...(patch.xyAnalysis || {})
  });

  const updatedRecord: CaseRecord = {
    ...prev,
    title: patch.title !== undefined ? patch.title.trim() : prev.title,
    requirementRaw: nextReq.trim(),
    businessGoal: nextGoal.trim(),
    xyAnalysis: recomputedXy,
    context: nextContext,
    updatedAt: new Date().toISOString()
  };

  return recomputeAndPersistCase(db, updatedRecord, 'CASE_UPDATED', 'Consultor', {
    fieldsUpdated: Object.keys(patch)
  });
}

export function upsertInterviewAnswer(
  db: DatabaseSync,
  caseId: string,
  input: {
    questionId: string;
    questionText: string;
    layer: AuditLayer;
    answerType: AnswerType;
    answerValue: string;
    clarification?: string;
    isFact?: boolean;
  }
): CaseDetailResponse | null {
  const existing = getCaseDetail(db, caseId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const isFact =
    input.answerType === 'unknown' || input.answerType === 'not_applicable'
      ? false
      : input.isFact ?? true;

  db.prepare(`
    INSERT INTO interview_answers (
      id, case_id, question_id, question_text, layer,
      answer_type, answer_value, clarification, is_fact, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(case_id, question_id) DO UPDATE SET
      question_text = excluded.question_text,
      layer = excluded.layer,
      answer_type = excluded.answer_type,
      answer_value = excluded.answer_value,
      clarification = excluded.clarification,
      is_fact = excluded.is_fact,
      updated_at = excluded.updated_at
  `).run(
    crypto.randomUUID(),
    existing.caseRecord.id,
    input.questionId,
    input.questionText,
    input.layer,
    input.answerType,
    input.answerValue,
    input.clarification || '',
    isFact ? 1 : 0,
    now
  );

  const answers = getAnswers(db, existing.caseRecord.id);
  const nextContext: SapContext = {
    ...existing.caseRecord.context,
    unknowns: extractExplicitUnknowns(existing.caseRecord.context, answers)
  };
  const updatedRecord: CaseRecord = {
    ...existing.caseRecord,
    context: nextContext,
    updatedAt: now
  };

  return recomputeAndPersistCase(db, updatedRecord, 'ANSWER_SAVED', 'Consultor', {
    questionId: input.questionId,
    answerType: input.answerType
  });
}

export function selectAlternative(
  db: DatabaseSync,
  caseId: string,
  altCode: string,
  exceptionJustification?: string
): CaseDetailResponse | null {
  const existing = getCaseDetail(db, caseId);
  if (!existing) return null;

  const target = existing.alternatives.find((a) => a.code === altCode);
  if (!target) {
    throw new Error(`Alternativa ${altCode} no encontrada en el caso.`);
  }

  db.prepare('UPDATE alternatives SET is_recommended = 0 WHERE case_id = ?').run(
    existing.caseRecord.id
  );
  db.prepare(
    'UPDATE alternatives SET is_recommended = 1, exception_justification = ? WHERE case_id = ? AND code = ?'
  ).run(
    exceptionJustification ?? target.exceptionJustification ?? '',
    existing.caseRecord.id,
    altCode
  );

  const updatedAlts = getAlternatives(db, existing.caseRecord.id);
  const updatedHash = computeMaterialHash(existing.caseRecord, existing.answers, updatedAlts);
  const now = new Date().toISOString();

  invalidatePriorApprovalIfNeeded(db, existing.caseRecord, updatedHash, 'Cambio de alternativa recomendada');

  db.prepare('UPDATE cases SET material_hash = ?, updated_at = ? WHERE id = ?').run(
    updatedHash,
    now,
    existing.caseRecord.id
  );
  logAuditEvent(db, existing.caseRecord.id, 'ALTERNATIVE_SELECTED', 'Consultor', {
    altCode,
    hasExceptionJustification: Boolean(exceptionJustification?.trim())
  });

  return getCaseDetail(db, existing.caseRecord.id);
}

export async function submitReview(
  db: DatabaseSync,
  caseId: string,
  input: {
    reviewerName: string;
    decision: 'approved' | 'rejected' | 'changes_requested';
    comments: string;
  },
  aiAdapter?: HybridAIAdapter
): Promise<CaseDetailResponse> {
  const detail = getCaseDetail(db, caseId);
  if (!detail) {
    throw new Error('Caso no encontrado');
  }

  if (input.decision === 'approved' && !detail.readiness.canApprove) {
    throw new Error(
      `No se puede aprobar debido a bloqueos críticos de Readiness: ${detail.readiness.criticalBlockers.join(' | ')}`
    );
  }

  const now = new Date().toISOString();
  const reviewId = crypto.randomUUID();
  const review: ReviewRecord = {
    id: reviewId,
    caseId: detail.caseRecord.id,
    reviewerName: input.reviewerName.trim(),
    decision: input.decision,
    comments: input.comments.trim(),
    materialHashAtReview: detail.caseRecord.materialHash,
    isInvalidated: false,
    invalidationReason: '',
    createdAt: now
  };

  db.prepare(`
    INSERT INTO reviews (
      id, case_id, reviewer_name, decision, comments,
      material_hash_at_review, is_invalidated, invalidation_reason, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, '', ?)
  `).run(
    review.id,
    review.caseId,
    review.reviewerName,
    review.decision,
    review.comments,
    review.materialHashAtReview,
    review.createdAt
  );

  const nextStatus: CaseStatus =
    input.decision === 'approved'
      ? 'approved'
      : input.decision === 'rejected'
        ? 'rejected'
        : 'in_discovery';

  db.prepare('UPDATE cases SET status = ?, updated_at = ? WHERE id = ?').run(
    nextStatus,
    now,
    detail.caseRecord.id
  );

  if (input.decision === 'approved') {
    let generated = generateUatAndSpec(
      detail.caseRecord,
      detail.findings,
      detail.alternatives,
      detail.impact,
      review
    );
    if (aiAdapter?.isLiveReady()) {
      const aiRes = await aiAdapter.generateSpecAndUatWithAI(
        detail.caseRecord,
        detail.findings,
        detail.alternatives,
        detail.impact,
        review
      );
      if (aiRes.ok) {
        generated = { spec: aiRes.spec, scenarios: aiRes.scenarios };
        saveCaseAiState(db, detail.caseRecord.id, { aiSpec: aiRes.spec });
      }
    }
    replaceUatScenarios(db, detail.caseRecord.id, generated.scenarios);
  } else {
    db.prepare('DELETE FROM uat_scenarios WHERE case_id = ?').run(detail.caseRecord.id);
    saveCaseAiState(db, detail.caseRecord.id, { aiSpec: null });
  }

  logAuditEvent(db, detail.caseRecord.id, 'REVIEW_SUBMITTED', input.reviewerName, {
    decision: input.decision,
    comments: input.comments
  });

  return getCaseDetail(db, detail.caseRecord.id)!;
}

export function archiveCase(db: DatabaseSync, caseId: string): CaseRecord | null {
  const detail = getCaseDetail(db, caseId);
  if (!detail) return null;
  const now = new Date().toISOString();
  db.prepare("UPDATE cases SET status = 'archived', archived_at = ?, updated_at = ? WHERE id = ?").run(
    now,
    now,
    detail.caseRecord.id
  );
  logAuditEvent(db, detail.caseRecord.id, 'CASE_ARCHIVED', 'Consultor', {});
  return getCaseDetail(db, detail.caseRecord.id)!.caseRecord;
}

export function reopenCase(db: DatabaseSync, caseId: string): CaseRecord | null {
  const detail = getCaseDetail(db, caseId);
  if (!detail) return null;
  const now = new Date().toISOString();
  db.prepare("UPDATE cases SET status = 'in_discovery', archived_at = NULL, updated_at = ? WHERE id = ?").run(
    now,
    detail.caseRecord.id
  );
  logAuditEvent(db, detail.caseRecord.id, 'CASE_REOPENED', 'Consultor', {});
  return getCaseDetail(db, detail.caseRecord.id)!.caseRecord;
}

function recomputeAndPersistCase(
  db: DatabaseSync,
  caseRecord: CaseRecord,
  eventType: string,
  actor: string,
  eventDetails: Record<string, unknown>
): CaseDetailResponse {
  const answers = getAnswers(db, caseRecord.id);
  const catalog = listKnowledgeCatalog(db);
  const matchedKb = matchKnowledgeCatalog(caseRecord, catalog);
  const existingAlts = getAlternatives(db, caseRecord.id);
  const freshAlts = generateAlternatives(caseRecord, matchedKb, answers);

  // Preservar selección del usuario si existía
  const prevRecommended = existingAlts.find((a) => a.isRecommended);
  if (prevRecommended) {
    for (const a of freshAlts) {
      a.isRecommended = a.code === prevRecommended.code;
      if (a.isRecommended && prevRecommended.exceptionJustification) {
        a.exceptionJustification = prevRecommended.exceptionJustification;
      }
    }
  }

  const findings = detectFindingsAndContradictions(caseRecord, answers);
  const newHash = computeMaterialHash(caseRecord, answers, freshAlts);

  const invalidated = invalidatePriorApprovalIfNeeded(
    db,
    caseRecord,
    newHash,
    `Modificación material (${eventType})`
  );
  const nextStatus: CaseStatus = invalidated ? 'in_discovery' : caseRecord.status;

  db.prepare(`
    UPDATE cases SET
      title = ?,
      status = ?,
      requirement_raw = ?,
      business_goal = ?,
      xy_analysis_json = ?,
      context_json = ?,
      material_hash = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    caseRecord.title,
    nextStatus,
    caseRecord.requirementRaw,
    caseRecord.businessGoal,
    JSON.stringify(caseRecord.xyAnalysis),
    JSON.stringify(caseRecord.context),
    newHash,
    caseRecord.updatedAt,
    caseRecord.id
  );

  replaceFindings(db, caseRecord.id, findings);
  replaceAlternatives(db, caseRecord.id, freshAlts);
  logAuditEvent(db, caseRecord.id, eventType, actor, {
    ...eventDetails,
    approvalInvalidated: invalidated
  });

  return getCaseDetail(db, caseRecord.id)!;
}

function invalidatePriorApprovalIfNeeded(
  db: DatabaseSync,
  caseRecord: CaseRecord,
  newHash: string,
  reason: string
): boolean {
  if (newHash === caseRecord.materialHash) return false;
  const activeApprovals = db
    .prepare(
      "SELECT id FROM reviews WHERE case_id = ? AND decision = 'approved' AND is_invalidated = 0"
    )
    .all(caseRecord.id) as Array<{ id: string }>;

  if (activeApprovals.length === 0) return false;

  db.prepare(
    "UPDATE reviews SET is_invalidated = 1, invalidation_reason = ? WHERE case_id = ? AND decision = 'approved' AND is_invalidated = 0"
  ).run(reason, caseRecord.id);
  db.prepare('DELETE FROM uat_scenarios WHERE case_id = ?').run(caseRecord.id);
  db.prepare("UPDATE cases SET status = 'in_discovery' WHERE id = ?").run(caseRecord.id);
  logAuditEvent(db, caseRecord.id, 'APPROVAL_INVALIDATED', 'Motor Determinístico', { reason });
  return true;
}

function replaceFindings(db: DatabaseSync, caseId: string, findings: Finding[]): void {
  db.prepare('DELETE FROM findings WHERE case_id = ?').run(caseId);
  const stmt = db.prepare(`
    INSERT INTO findings (id, case_id, code, kind, title, description, source_ref, severity, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const f of findings) {
    stmt.run(f.id, caseId, f.code, f.kind, f.title, f.description, f.sourceRef, f.severity, f.createdAt);
  }
}

function replaceAlternatives(db: DatabaseSync, caseId: string, alts: Alternative[]): void {
  db.prepare('DELETE FROM alternatives WHERE case_id = ?').run(caseId);
  const stmt = db.prepare(`
    INSERT INTO alternatives (
      id, case_id, code, category, title, summary, pros_json, cons_json, risks_json,
      impact_level, effort_qualitative, prerequisites_json, assumptions_json,
      rationale, is_recommended, exception_justification, evidence_codes_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of alts) {
    stmt.run(
      a.id,
      caseId,
      a.code,
      a.category,
      a.title,
      a.summary,
      JSON.stringify(a.pros),
      JSON.stringify(a.cons),
      JSON.stringify(a.risks),
      a.impactLevel,
      a.effortQualitative,
      JSON.stringify(a.prerequisites),
      JSON.stringify(a.assumptions),
      a.rationale,
      a.isRecommended ? 1 : 0,
      a.exceptionJustification,
      JSON.stringify(a.evidenceCodes)
    );
  }
}

function replaceUatScenarios(db: DatabaseSync, caseId: string, scenarios: UatScenario[]): void {
  db.prepare('DELETE FROM uat_scenarios WHERE case_id = ?').run(caseId);
  const stmt = db.prepare(`
    INSERT INTO uat_scenarios (
      id, case_id, code, trace_req_id, trace_alt_id, trace_finding_id,
      title, scenario_type, preconditions, steps_json, expected_result, generated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const u of scenarios) {
    stmt.run(
      u.id,
      caseId,
      u.code,
      u.traceReqId,
      u.traceAltId,
      u.traceFindingId,
      u.title,
      u.scenarioType,
      u.preconditions,
      JSON.stringify(u.steps),
      u.expectedResult,
      u.generatedAt
    );
  }
}

function logAuditEvent(
  db: DatabaseSync,
  caseId: string,
  eventType: string,
  actor: string,
  details: Record<string, unknown>
): void {
  db.prepare(`
    INSERT INTO audit_events (id, case_id, event_type, actor, details_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(crypto.randomUUID(), caseId, eventType, actor, JSON.stringify(details), new Date().toISOString());
}

export function exportWorkspaceBackup(db: DatabaseSync) {
  const cases = db.prepare('SELECT * FROM cases').all();
  const answers = db.prepare('SELECT * FROM interview_answers').all();
  const findings = db.prepare('SELECT * FROM findings').all();
  const alternatives = db.prepare('SELECT * FROM alternatives').all();
  const reviews = db.prepare('SELECT * FROM reviews').all();
  const auditEvents = db.prepare('SELECT * FROM audit_events').all();
  const uatScenarios = db.prepare('SELECT * FROM uat_scenarios').all();
  return {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    cases,
    answers,
    findings,
    alternatives,
    reviews,
    auditEvents,
    uatScenarios
  };
}

export interface BackupPayload {
  schemaVersion: string;
  cases: Array<Record<string, unknown>>;
  answers: Array<Record<string, unknown>>;
  findings: Array<Record<string, unknown>>;
  alternatives: Array<Record<string, unknown>>;
  reviews: Array<Record<string, unknown>>;
  auditEvents: Array<Record<string, unknown>>;
  uatScenarios: Array<Record<string, unknown>>;
}

export function restoreWorkspaceBackup(db: DatabaseSync, backup: BackupPayload): { restoredCases: number } {
  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare('DELETE FROM uat_scenarios').run();
    db.prepare('DELETE FROM audit_events').run();
    db.prepare('DELETE FROM reviews').run();
    db.prepare('DELETE FROM alternatives').run();
    db.prepare('DELETE FROM findings').run();
    db.prepare('DELETE FROM interview_answers').run();
    db.prepare('DELETE FROM cases').run();

    const insertCase = db.prepare(`
      INSERT INTO cases (
        id, code, title, status, is_demo, requirement_raw, business_goal,
        xy_analysis_json, context_json, material_hash, created_at, updated_at, archived_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of backup.cases) {
      insertCase.run(
        String(c.id),
        String(c.code),
        String(c.title),
        String(c.status),
        Number(c.is_demo || 0),
        String(c.requirement_raw),
        String(c.business_goal || ''),
        String(c.xy_analysis_json),
        String(c.context_json),
        String(c.material_hash),
        String(c.created_at),
        String(c.updated_at),
        c.archived_at ? String(c.archived_at) : null
      );
    }

    const insertAns = db.prepare(`
      INSERT INTO interview_answers (
        id, case_id, question_id, question_text, layer, answer_type, answer_value, clarification, is_fact, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of backup.answers) {
      insertAns.run(
        String(a.id),
        String(a.case_id),
        String(a.question_id),
        String(a.question_text),
        String(a.layer),
        String(a.answer_type),
        String(a.answer_value),
        String(a.clarification || ''),
        Number(a.is_fact || 0),
        String(a.updated_at)
      );
    }

    const insertFnd = db.prepare(`
      INSERT INTO findings (id, case_id, code, kind, title, description, source_ref, severity, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of backup.findings) {
      insertFnd.run(
        String(f.id),
        String(f.case_id),
        String(f.code),
        String(f.kind),
        String(f.title),
        String(f.description),
        String(f.source_ref),
        String(f.severity),
        String(f.created_at)
      );
    }

    const insertAlt = db.prepare(`
      INSERT INTO alternatives (
        id, case_id, code, category, title, summary, pros_json, cons_json, risks_json,
        impact_level, effort_qualitative, prerequisites_json, assumptions_json,
        rationale, is_recommended, exception_justification, evidence_codes_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const alt of backup.alternatives) {
      insertAlt.run(
        String(alt.id),
        String(alt.case_id),
        String(alt.code),
        String(alt.category),
        String(alt.title),
        String(alt.summary),
        String(alt.pros_json),
        String(alt.cons_json),
        String(alt.risks_json),
        String(alt.impact_level),
        String(alt.effort_qualitative),
        String(alt.prerequisites_json),
        String(alt.assumptions_json),
        String(alt.rationale),
        Number(alt.is_recommended || 0),
        String(alt.exception_justification || ''),
        String(alt.evidence_codes_json)
      );
    }

    const insertRev = db.prepare(`
      INSERT INTO reviews (
        id, case_id, reviewer_name, decision, comments, material_hash_at_review, is_invalidated, invalidation_reason, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of backup.reviews) {
      insertRev.run(
        String(r.id),
        String(r.case_id),
        String(r.reviewer_name),
        String(r.decision),
        String(r.comments),
        String(r.material_hash_at_review),
        Number(r.is_invalidated || 0),
        String(r.invalidation_reason || ''),
        String(r.created_at)
      );
    }

    const insertAud = db.prepare(`
      INSERT INTO audit_events (id, case_id, event_type, actor, details_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const e of backup.auditEvents) {
      insertAud.run(
        String(e.id),
        String(e.case_id),
        String(e.event_type),
        String(e.actor),
        String(e.details_json),
        String(e.created_at)
      );
    }

    const insertUat = db.prepare(`
      INSERT INTO uat_scenarios (
        id, case_id, code, trace_req_id, trace_alt_id, trace_finding_id, title, scenario_type, preconditions, steps_json, expected_result, generated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of backup.uatScenarios) {
      insertUat.run(
        String(u.id),
        String(u.case_id),
        String(u.code),
        String(u.trace_req_id),
        String(u.trace_alt_id),
        String(u.trace_finding_id),
        String(u.title),
        String(u.scenario_type),
        String(u.preconditions),
        String(u.steps_json),
        String(u.expected_result),
        String(u.generated_at)
      );
    }

    db.exec('COMMIT');
    return { restoredCases: backup.cases.length };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function getAnswers(db: DatabaseSync, caseId: string): InterviewAnswer[] {
  const rows = db
    .prepare('SELECT * FROM interview_answers WHERE case_id = ? ORDER BY updated_at ASC')
    .all(caseId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    caseId: String(r.case_id),
    questionId: String(r.question_id),
    questionText: String(r.question_text),
    layer: r.layer as AuditLayer,
    answerType: r.answer_type as AnswerType,
    answerValue: String(r.answer_value),
    clarification: String(r.clarification),
    isFact: Boolean(r.is_fact),
    updatedAt: String(r.updated_at)
  }));
}

function getFindings(db: DatabaseSync, caseId: string): Finding[] {
  const rows = db
    .prepare('SELECT * FROM findings WHERE case_id = ? ORDER BY code ASC')
    .all(caseId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    caseId: String(r.case_id),
    code: String(r.code),
    kind: r.kind as Finding['kind'],
    title: String(r.title),
    description: String(r.description),
    sourceRef: String(r.source_ref),
    severity: r.severity as Finding['severity'],
    createdAt: String(r.created_at)
  }));
}

function getAlternatives(db: DatabaseSync, caseId: string): Alternative[] {
  const rows = db
    .prepare('SELECT * FROM alternatives WHERE case_id = ? ORDER BY code ASC')
    .all(caseId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    caseId: String(r.case_id),
    code: String(r.code),
    category: r.category as Alternative['category'],
    title: String(r.title),
    summary: String(r.summary),
    pros: JSON.parse(String(r.pros_json)),
    cons: JSON.parse(String(r.cons_json)),
    risks: JSON.parse(String(r.risks_json)),
    impactLevel: r.impact_level as Alternative['impactLevel'],
    effortQualitative: String(r.effort_qualitative),
    prerequisites: JSON.parse(String(r.prerequisites_json)),
    assumptions: JSON.parse(String(r.assumptions_json)),
    rationale: String(r.rationale),
    isRecommended: Boolean(r.is_recommended),
    exceptionJustification: String(r.exception_justification),
    evidenceCodes: JSON.parse(String(r.evidence_codes_json))
  }));
}

function getReviews(db: DatabaseSync, caseId: string): ReviewRecord[] {
  const rows = db
    .prepare('SELECT * FROM reviews WHERE case_id = ? ORDER BY created_at DESC')
    .all(caseId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    caseId: String(r.case_id),
    reviewerName: String(r.reviewer_name),
    decision: r.decision as ReviewRecord['decision'],
    comments: String(r.comments),
    materialHashAtReview: String(r.material_hash_at_review),
    isInvalidated: Boolean(r.is_invalidated),
    invalidationReason: String(r.invalidation_reason),
    createdAt: String(r.created_at)
  }));
}

function getAuditEvents(db: DatabaseSync, caseId: string): AuditEvent[] {
  const rows = db
    .prepare('SELECT * FROM audit_events WHERE case_id = ? ORDER BY created_at DESC')
    .all(caseId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    caseId: String(r.case_id),
    eventType: String(r.event_type),
    actor: String(r.actor),
    details: JSON.parse(String(r.details_json)),
    createdAt: String(r.created_at)
  }));
}

function getUatScenarios(db: DatabaseSync, caseId: string): UatScenario[] {
  const rows = db
    .prepare('SELECT * FROM uat_scenarios WHERE case_id = ? ORDER BY code ASC')
    .all(caseId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    caseId: String(r.case_id),
    code: String(r.code),
    traceReqId: String(r.trace_req_id),
    traceAltId: String(r.trace_alt_id),
    traceFindingId: String(r.trace_finding_id),
    title: String(r.title),
    scenarioType: r.scenario_type as UatScenario['scenarioType'],
    preconditions: String(r.preconditions),
    steps: JSON.parse(String(r.steps_json)),
    expectedResult: String(r.expected_result),
    generatedAt: String(r.generated_at)
  }));
}

function mapCaseRow(r: Record<string, unknown>): CaseRecord {
  return {
    id: String(r.id),
    code: String(r.code),
    title: String(r.title),
    status: r.status as CaseStatus,
    isDemo: Boolean(r.is_demo),
    requirementRaw: String(r.requirement_raw),
    businessGoal: String(r.business_goal),
    xyAnalysis: JSON.parse(String(r.xy_analysis_json)),
    context: JSON.parse(String(r.context_json)),
    materialHash: String(r.material_hash),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    archivedAt: r.archived_at ? String(r.archived_at) : null
  };
}

function mapKnowledgeRow(r: Record<string, unknown>): KnowledgeCatalogItem {
  return {
    id: String(r.id),
    code: String(r.code),
    module: r.module as KnowledgeCatalogItem['module'],
    product: String(r.product),
    releaseRange: String(r.release_range),
    country: String(r.country),
    topic: String(r.topic),
    title: String(r.title),
    standardCapability: String(r.standard_capability),
    imgObjects: JSON.parse(String(r.img_objects_json)),
    verificationStatus: r.verification_status as KnowledgeCatalogItem['verificationStatus'],
    sourceTitle: String(r.source_title),
    sourceUrl: String(r.source_url),
    catalogVersion: String(r.catalog_version),
    reviewedAt: String(r.reviewed_at)
  };
}

interface CaseAiState {
  dynamicQuestions: import('../../shared/types.js').InterviewQuestion[];
  aiImpact: import('../../shared/types.js').ImpactAnalysis | null;
  aiSpec: FunctionalSpec | null;
}

function getCaseAiState(db: DatabaseSync, caseId: string): CaseAiState | null {
  const row = db
    .prepare('SELECT * FROM case_ai_state WHERE case_id = ?')
    .get(caseId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    dynamicQuestions: row.dynamic_questions_json
      ? JSON.parse(String(row.dynamic_questions_json))
      : [],
    aiImpact: row.ai_diagnosis_json ? JSON.parse(String(row.ai_diagnosis_json)) : null,
    aiSpec: row.ai_spec_json ? JSON.parse(String(row.ai_spec_json)) : null
  };
}

function saveCaseAiState(
  db: DatabaseSync,
  caseId: string,
  patch: {
    dynamicQuestions?: import('../../shared/types.js').InterviewQuestion[];
    aiImpact?: import('../../shared/types.js').ImpactAnalysis | null;
    aiSpec?: FunctionalSpec | null;
  }
): void {
  const current = getCaseAiState(db, caseId) || {
    dynamicQuestions: [],
    aiImpact: null,
    aiSpec: null
  };
  const nextQuestions =
    patch.dynamicQuestions !== undefined ? patch.dynamicQuestions : current.dynamicQuestions;
  const nextImpact = patch.aiImpact !== undefined ? patch.aiImpact : current.aiImpact;
  const nextSpec = patch.aiSpec !== undefined ? patch.aiSpec : current.aiSpec;

  db.prepare(
    `INSERT INTO case_ai_state (case_id, dynamic_questions_json, ai_diagnosis_json, ai_spec_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(case_id) DO UPDATE SET
       dynamic_questions_json = excluded.dynamic_questions_json,
       ai_diagnosis_json = excluded.ai_diagnosis_json,
       ai_spec_json = excluded.ai_spec_json,
       updated_at = excluded.updated_at`
  ).run(
    caseId,
    JSON.stringify(nextQuestions),
    nextImpact ? JSON.stringify(nextImpact) : null,
    nextSpec ? JSON.stringify(nextSpec) : null,
    new Date().toISOString()
  );
}

function mergeQuestions(
  base: import('../../shared/types.js').InterviewQuestion[],
  dynamic: import('../../shared/types.js').InterviewQuestion[]
): import('../../shared/types.js').InterviewQuestion[] {
  if (!dynamic.length) return base;
  const map = new Map<string, import('../../shared/types.js').InterviewQuestion>();
  for (const q of base) map.set(q.id, q);
  for (const q of dynamic) map.set(q.id, q);
  return Array.from(map.values());
}

export async function runAIDiscoveryForCase(
  db: DatabaseSync,
  caseId: string,
  aiAdapter: HybridAIAdapter
): Promise<{
  detail: CaseDetailResponse;
  usedLiveAI: boolean;
  stepsExecuted: string[];
  fallbackReason: string | null;
}> {
  const detail = getCaseDetail(db, caseId);
  if (!detail) {
    throw new Error('Caso no encontrado');
  }

  if (!aiAdapter.isLiveReady()) {
    return {
      detail,
      usedLiveAI: false,
      stepsExecuted: ['Motor determinístico activo (MODO DEMO / no verificado como LIVE)'],
      fallbackReason: aiAdapter.getStatus().lastFallbackReason
    };
  }

  const stepsExecuted: string[] = [];
  let fallbackReason: string | null = null;

  // 1. Interpretación XY con IA
  const xyRes = await aiAdapter.analyzeXyWithAI(
    detail.caseRecord.id,
    detail.caseRecord.requirementRaw,
    detail.caseRecord.businessGoal,
    detail.caseRecord.context
  );
  if (xyRes.ok) {
    stepsExecuted.push('XY_INTERPRETATION (LIVE)');
    const nextXy: XyAnalysis = {
      ...detail.caseRecord.xyAnalysis,
      xProblem: xyRes.data.xProblem,
      yProposedSolution: xyRes.data.yProposedSolution,
      hypotheses: xyRes.data.hypotheses,
      inferences: xyRes.data.inferences,
      openQuestions: xyRes.data.openQuestions
    };
    db.prepare('UPDATE cases SET xy_analysis_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(nextXy),
      new Date().toISOString(),
      detail.caseRecord.id
    );
  } else {
    fallbackReason = xyRes.error;
  }

  const refreshedAfterXy = getCaseDetail(db, detail.caseRecord.id)!;

  // 2. Preguntas dinámicas contextuales con IA (recibiendo respuestas anteriores)
  const qRes = await aiAdapter.generateQuestionsWithAI(
    refreshedAfterXy.caseRecord,
    refreshedAfterXy.answers
  );
  if (qRes.ok) {
    stepsExecuted.push('ADAPTIVE_INTERVIEW (LIVE)');
    saveCaseAiState(db, detail.caseRecord.id, { dynamicQuestions: qRes.questions });
  } else if (!fallbackReason) {
    fallbackReason = qRes.error;
  }

  // 3. Alternativas Fit-to-Standard + Análisis de impacto/riesgos con IA
  const altRes = await aiAdapter.generateAlternativesAndImpactWithAI(
    refreshedAfterXy.caseRecord,
    refreshedAfterXy.answers,
    refreshedAfterXy.matchedKnowledge
  );
  if (altRes.ok) {
    stepsExecuted.push('ALTERNATIVES_AND_IMPACT (LIVE)');
    const evidenceCodes = refreshedAfterXy.matchedKnowledge.map((k) => k.code);
    const aiAlts: Alternative[] = altRes.data.alternatives.map((a) => ({
      id: crypto.randomUUID(),
      caseId: detail.caseRecord.id,
      code: a.code,
      category: a.category,
      title: a.title,
      summary: a.summary,
      pros: a.pros,
      cons: a.cons,
      risks: a.risks,
      impactLevel: a.impactLevel,
      effortQualitative: a.effortQualitative,
      prerequisites: a.prerequisites,
      assumptions: a.assumptions,
      rationale: a.rationale,
      isRecommended: a.isRecommended,
      exceptionJustification: '',
      evidenceCodes
    }));
    replaceAlternatives(db, detail.caseRecord.id, aiAlts);
    saveCaseAiState(db, detail.caseRecord.id, {
      aiImpact: {
        ...altRes.data.impact,
        normativeDisclaimer:
          'Aviso normativo: la IA no emite certeza legal ni fiscal. Toda regla con impacto laboral o impositivo requiere validación formal local.'
      }
    });
  } else if (!fallbackReason) {
    fallbackReason = altRes.error;
  }

  // Recalcular hallazgos y hash material con motor determinístico
  const latest = getCaseDetail(db, detail.caseRecord.id)!;
  const findings = detectFindingsAndContradictions(latest.caseRecord, latest.answers);
  replaceFindings(db, latest.caseRecord.id, findings);
  const newHash = computeMaterialHash(latest.caseRecord, latest.answers, latest.alternatives);
  db.prepare('UPDATE cases SET material_hash = ?, updated_at = ? WHERE id = ?').run(
    newHash,
    new Date().toISOString(),
    latest.caseRecord.id
  );
  logAuditEvent(db, latest.caseRecord.id, 'AI_DISCOVERY_EXECUTED', 'HybridAIAdapter', {
    stepsExecuted,
    fallbackReason
  });

  return {
    detail: getCaseDetail(db, latest.caseRecord.id)!,
    usedLiveAI: stepsExecuted.length > 0,
    stepsExecuted,
    fallbackReason
  };
}
