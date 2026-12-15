import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let dbInstance: DatabaseSync | null = null;
let currentDbPath: string | null = null;

export function getDatabase(dbPathOverride?: string): DatabaseSync {
  const defaultPath = process.env.VERCEL ? '/tmp/fde-discovery.db' : './data/fde-discovery.db';
  const targetPath = path.resolve(
    dbPathOverride || process.env.DB_PATH || defaultPath
  );

  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    currentDbPath = null;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      requirement_raw TEXT NOT NULL,
      business_goal TEXT NOT NULL DEFAULT '',
      xy_analysis_json TEXT NOT NULL,
      context_json TEXT NOT NULL,
      material_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      archived_at TEXT
    );

    CREATE TABLE IF NOT EXISTS interview_answers (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      question_text TEXT NOT NULL,
      layer TEXT NOT NULL,
      answer_type TEXT NOT NULL,
      answer_value TEXT NOT NULL,
      clarification TEXT NOT NULL DEFAULT '',
      is_fact INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(case_id, question_id),
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS findings (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      code TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      severity TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS knowledge_catalog (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      module TEXT NOT NULL,
      product TEXT NOT NULL,
      release_range TEXT NOT NULL,
      country TEXT NOT NULL,
      topic TEXT NOT NULL,
      title TEXT NOT NULL,
      standard_capability TEXT NOT NULL,
      img_objects_json TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      source_title TEXT NOT NULL,
      source_url TEXT NOT NULL,
      catalog_version TEXT NOT NULL,
      reviewed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alternatives (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      code TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      pros_json TEXT NOT NULL,
      cons_json TEXT NOT NULL,
      risks_json TEXT NOT NULL,
      impact_level TEXT NOT NULL,
      effort_qualitative TEXT NOT NULL,
      prerequisites_json TEXT NOT NULL,
      assumptions_json TEXT NOT NULL,
      rationale TEXT NOT NULL,
      is_recommended INTEGER NOT NULL DEFAULT 0,
      exception_justification TEXT NOT NULL DEFAULT '',
      evidence_codes_json TEXT NOT NULL,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      reviewer_name TEXT NOT NULL,
      decision TEXT NOT NULL,
      comments TEXT NOT NULL,
      material_hash_at_review TEXT NOT NULL,
      is_invalidated INTEGER NOT NULL DEFAULT 0,
      invalidation_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      actor TEXT NOT NULL,
      details_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS uat_scenarios (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      code TEXT NOT NULL,
      trace_req_id TEXT NOT NULL,
      trace_alt_id TEXT NOT NULL,
      trace_finding_id TEXT NOT NULL,
      title TEXT NOT NULL,
      scenario_type TEXT NOT NULL,
      preconditions TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      expected_result TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_operation_logs (
      id TEXT PRIMARY KEY,
      case_id TEXT,
      operation_type TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      mode_used TEXT NOT NULL,
      duration_ms INTEGER NOT NULL,
      tokens_total INTEGER,
      status TEXT NOT NULL,
      error_message TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS case_ai_state (
      case_id TEXT PRIMARY KEY,
      dynamic_questions_json TEXT,
      ai_diagnosis_json TEXT,
      ai_spec_json TEXT,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );
  `);
}
