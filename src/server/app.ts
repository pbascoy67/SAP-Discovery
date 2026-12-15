import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { z } from 'zod';
import { HybridAIAdapter } from './ai/aiAdapter.js';
import { getDatabase } from './db/database.js';
import {
  archiveCase,
  createCase,
  exportWorkspaceBackup,
  getCaseDetail,
  listCases,
  listKnowledgeCatalog,
  reopenCase,
  restoreDemoCases,
  restoreWorkspaceBackup,
  runAIDiscoveryForCase,
  seedInitialData,
  selectAlternative,
  submitReview,
  updateCase,
  upsertInterviewAnswer
} from './services/caseService.js';
import { generateFunctionalSpecDocx } from './services/docxExportService.js';
import {
  DEFAULT_FUNCTIONAL_SPEC_TEMPLATE,
  exportDiagnosisMarkdown,
  exportUatCsv,
  renderFunctionalDocumentFromTemplate
} from './services/exportService.js';

const SapModuleEnum = z.enum([
  'SAP_HCM_PT',
  'SAP_HCM_PY',
  'SF_EC',
  'SF_ECP',
  'SF_TIME_OFF',
  'SF_TIME_TRACKING',
  'SAP_FI',
  'SAP_CO',
  'SAP_MM',
  'SAP_SD',
  'SAP_OTHER'
]);

const ContextSchema = z.object({
  module: SapModuleEnum,
  product: z.string().min(1).max(120),
  release: z.string().max(120).default(''),
  country: z.string().max(80).default(''),
  process: z.string().max(200).default(''),
  knownConfig: z.string().max(400).default(''),
  scope: z.string().max(300).default(''),
  stakeholders: z.string().max(300).default(''),
  constraints: z.string().max(400).default(''),
  unknowns: z.array(z.string()).default([])
});

const CreateCaseSchema = z.object({
  title: z.string().trim().min(3, 'El título debe tener al menos 3 caracteres').max(180),
  requirementRaw: z
    .string()
    .trim()
    .min(1, 'El requerimiento inicial es obligatorio')
    .max(3000),
  businessGoal: z.string().max(1000).optional(),
  context: ContextSchema,
  isDemo: z.boolean().optional()
});

const UpdateCaseSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  requirementRaw: z.string().trim().min(1).max(3000).optional(),
  businessGoal: z.string().max(1000).optional(),
  xyAnalysis: z
    .object({
      xProblem: z.string().max(1000).optional(),
      yProposedSolution: z.string().max(1000).optional()
    })
    .optional(),
  context: ContextSchema.partial().optional()
});

const UpsertAnswerSchema = z.object({
  questionId: z.string().min(1).max(60),
  questionText: z.string().min(1).max(500),
  layer: z.enum(['objective', 'legal_constraints', 'sap_config', 'integration_impact']),
  answerType: z.enum(['option', 'custom', 'unknown', 'not_applicable']),
  answerValue: z.string().min(1).max(1000),
  clarification: z.string().max(1000).optional(),
  isFact: z.boolean().optional()
});

const SelectAlternativeSchema = z.object({
  altCode: z.string().min(1).max(30),
  exceptionJustification: z.string().max(1000).optional()
});

const ReviewSchema = z.object({
  reviewerName: z.string().trim().min(2, 'Nombre del revisor requerido').max(120),
  decision: z.enum(['approved', 'rejected', 'changes_requested']),
  comments: z.string().trim().min(3, 'Comentario de auditoría requerido').max(1500)
});

export interface AppOptions {
  dbPath?: string;
  dbOverride?: DatabaseSync;
  aiAdapter?: HybridAIAdapter;
}

export function createApp(options?: AppOptions) {
  const db = options?.dbOverride || getDatabase(options?.dbPath);
  seedInitialData(db);
  const aiAdapter = options?.aiAdapter || new HybridAIAdapter();
  aiAdapter.attachDatabase(db);

  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"]
        }
      }
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)) {
          return callback(null, true);
        }
        if (process.env.VERCEL && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origen CORS no autorizado para instancia local'));
      }
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Protección UTF-8 estricto: rechaza payloads que ya lleguen con U+FFFD () por mala codificación del cliente
  app.use((req, res, next) => {
    if (req.body && typeof req.body === 'object') {
      const serialized = JSON.stringify(req.body);
      if (serialized.includes('\uFFFD')) {
        res.status(400).json({
          error:
            'Se detectaron caracteres inválidos o corruptos (U+FFFD). Verificá que la solicitud utilice codificación UTF-8.'
        });
        return;
      }
    }
    res.setHeader('Content-Language', 'es');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', version: '2.0.0', mode: aiAdapter.getStatus().mode });
  });

  app.get('/api/status', (_req, res) => {
    res.json({
      appVersion: '2.0.0',
      ai: aiAdapter.getStatus()
    });
  });

  app.get('/api/ai/config', (_req, res) => {
    res.json({ status: aiAdapter.getStatus() });
  });

  const AiConfigSchema = z.object({
    provider: z.enum(['demo', 'gemini', 'groq', 'grok', 'openrouter', 'openai_compatible']),
    enabled: z.boolean(),
    model: z.string().max(120).optional(),
    baseUrl: z.string().max(300).optional(),
    apiKey: z.string().max(400).optional(),
    clearApiKey: z.boolean().optional()
  });

  app.post('/api/ai/config', (req, res) => {
    const parsed = AiConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Configuración IA inválida', details: parsed.error.flatten() });
      return;
    }
    const status = aiAdapter.updateConfig(parsed.data);
    res.json({ status });
  });

  app.post('/api/ai/test', async (_req, res) => {
    const result = await aiAdapter.testConnection();
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.get('/api/ai/logs', (_req, res) => {
    res.json({ logs: aiAdapter.listLogs(40) });
  });

  app.get('/api/knowledge', (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const module = typeof req.query.module === 'string' ? req.query.module : undefined;
    const verification =
      typeof req.query.verification === 'string' ? req.query.verification : undefined;
    res.json({ items: listKnowledgeCatalog(db, { search, module, verification }) });
  });

  app.get('/api/cases', (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const module = typeof req.query.module === 'string' ? req.query.module : undefined;
    const includeArchived = req.query.includeArchived === 'true';
    res.json({ cases: listCases(db, { search, status, module, includeArchived }) });
  });

  app.post('/api/cases', (req, res) => {
    const parsed = CreateCaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Datos inválidos al crear caso',
        details: parsed.error.flatten()
      });
      return;
    }
    const created = createCase(db, parsed.data);
    res.status(201).json(created);
  });

  app.get('/api/cases/:id', (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    res.json(detail);
  });

  app.patch('/api/cases/:id', (req, res) => {
    const parsed = UpdateCaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Datos inválidos al actualizar caso',
        details: parsed.error.flatten()
      });
      return;
    }
    const updated = updateCase(db, req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/cases/:id/archive', (req, res) => {
    const archived = archiveCase(db, req.params.id);
    if (!archived) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    res.json({ caseRecord: archived });
  });

  app.post('/api/cases/:id/reopen', (req, res) => {
    const reopened = reopenCase(db, req.params.id);
    if (!reopened) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    res.json({ caseRecord: reopened });
  });

  app.post('/api/cases/:id/answers', (req, res) => {
    const parsed = UpsertAnswerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Respuesta inválida',
        details: parsed.error.flatten()
      });
      return;
    }
    const updated = upsertInterviewAnswer(db, req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/cases/:id/alternatives/select', (req, res) => {
    const parsed = SelectAlternativeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Selección de alternativa inválida',
        details: parsed.error.flatten()
      });
      return;
    }
    try {
      const updated = selectAlternative(
        db,
        req.params.id,
        parsed.data.altCode,
        parsed.data.exceptionJustification
      );
      if (!updated) {
        res.status(404).json({ error: 'Caso no encontrado' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Error al seleccionar alternativa' });
    }
  });

  app.post('/api/cases/:id/review', async (req, res) => {
    const parsed = ReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Datos de revisión inválidos',
        details: parsed.error.flatten()
      });
      return;
    }
    try {
      const result = await submitReview(db, req.params.id, parsed.data, aiAdapter);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'No se pudo registrar la revisión' });
    }
  });

  app.post('/api/cases/:id/ai-discovery', async (req, res) => {
    try {
      const outcome = await runAIDiscoveryForCase(db, req.params.id, aiAdapter);
      res.json(outcome);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Caso no encontrado' });
    }
  });

  app.post('/api/cases/:id/ai-enrich', async (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    const outcome = await aiAdapter.enrichCase(detail.caseRecord);
    res.json(outcome);
  });

  app.get('/api/cases/:id/export/markdown', (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    const md = exportDiagnosisMarkdown(detail);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${detail.caseRecord.code}-diagnostico.md"`
    );
    res.send(md);
  });

  app.get('/api/cases/:id/export/json', (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${detail.caseRecord.code}-discovery.json"`
    );
    res.send(JSON.stringify(detail, null, 2));
  });

  app.get('/api/cases/:id/export/uat.csv', (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    try {
      const csv = exportUatCsv(detail);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${detail.caseRecord.code}-uat.csv"`
      );
      res.send(csv);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Exportación UAT bloqueada' });
    }
  });

  app.post('/api/cases/:id/export/custom-template', (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    const schema = z.object({
      templateContent: z.string().max(50000).optional(),
      exclusions: z.string().max(2000).optional()
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Template inválido' });
      return;
    }
    try {
      const tpl = parsed.data.templateContent?.trim() || DEFAULT_FUNCTIONAL_SPEC_TEMPLATE;
      const renderedDocument = renderFunctionalDocumentFromTemplate(
        detail,
        tpl,
        parsed.data.exclusions
      );
      res.json({ renderedDocument });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Documento bloqueado' });
    }
  });

  app.post('/api/cases/:id/export/docx', async (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    const schema = z.object({
      exclusions: z.string().max(2000).optional()
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Parámetros inválidos' });
      return;
    }
    try {
      const buffer = await generateFunctionalSpecDocx(detail, parsed.data.exclusions);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="FS-${detail.caseRecord.code}_Especificacion_Funcional.docx"`
      );
      res.send(buffer);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Exportación Word bloqueada' });
    }
  });

  app.get('/api/cases/:id/export/docx', async (req, res) => {
    const detail = getCaseDetail(db, req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Caso no encontrado' });
      return;
    }
    try {
      const buffer = await generateFunctionalSpecDocx(detail);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="FS-${detail.caseRecord.code}_Especificacion_Funcional.docx"`
      );
      res.send(buffer);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Exportación Word bloqueada' });
    }
  });

  app.post('/api/demo/restore', (_req, res) => {
    const result = restoreDemoCases(db);
    res.json({
      message: 'Datos de ejemplo restaurados sin modificar casos propios.',
      ...result
    });
  });

  app.get('/api/backup', (_req, res) => {
    const backup = exportWorkspaceBackup(db);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="fde-discovery-backup.json"');
    res.send(JSON.stringify(backup, null, 2));
  });

  const BackupRestoreSchema = z.object({
    schemaVersion: z.literal('1.0'),
    cases: z.array(z.record(z.string(), z.unknown())),
    answers: z.array(z.record(z.string(), z.unknown())),
    findings: z.array(z.record(z.string(), z.unknown())),
    alternatives: z.array(z.record(z.string(), z.unknown())),
    reviews: z.array(z.record(z.string(), z.unknown())),
    auditEvents: z.array(z.record(z.string(), z.unknown())),
    uatScenarios: z.array(z.record(z.string(), z.unknown()))
  });

  app.post('/api/backup/restore', (req, res) => {
    const parsed = BackupRestoreSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Formato de backup inválido', details: parsed.error.flatten() });
      return;
    }
    const result = restoreWorkspaceBackup(db, parsed.data);
    res.json({ message: 'Backup restaurado correctamente.', ...result });
  });

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  // Servir frontend compilado si existe dist/
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'JSON malformado en el cuerpo de la petición' });
      return;
    }
    if (err instanceof Error && err.message.includes('CORS')) {
      res.status(403).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Error interno controlado en el servidor local' });
  });

  return app;
}
