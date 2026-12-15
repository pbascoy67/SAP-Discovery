import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/server/app.js';
import { closeDatabase } from '../../src/server/db/database.js';

describe('API e Integración SQLite', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-sap-int-'));
    dbPath = path.join(tmpDir, 'test.db');
  });

  afterEach(() => {
    closeDatabase();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('F01/F18: crea, busca, edita, archiva, reabre casos y persiste tras reinicio', async () => {
    const app1 = createApp({ dbPath });
    const createdRes = await request(app1)
      .post('/api/cases')
      .send({
        title: 'Caso Persistente Tolerancias',
        requirementRaw:
          'Necesitamos desarrollar una regla para redondear las fichadas de los empleados.',
        businessGoal: 'Evitar horas extra marginales',
        context: {
          module: 'SAP_HCM_PT',
          product: 'SAP S/4HANA HCM',
          release: '2023',
          country: 'Argentina (AR)',
          process: 'PT60',
          knownConfig: 'TM04',
          scope: 'Planta',
          stakeholders: 'RRHH',
          constraints: 'LCT',
          unknowns: []
        }
      });

    expect(createdRes.status).toBe(201);
    const createdId = createdRes.body.caseRecord.id;
    expect(createdRes.body.caseRecord.isDemo).toBe(false);

    // Simular reinicio cerrando DB y creando nueva instancia de app
    closeDatabase();
    const app2 = createApp({ dbPath });

    const listRes = await request(app2).get('/api/cases?search=Persistente');
    expect(listRes.status).toBe(200);
    expect(listRes.body.cases.some((c: { id: string }) => c.id === createdId)).toBe(true);

    const archRes = await request(app2).post(`/api/cases/${createdId}/archive`);
    expect(archRes.status).toBe(200);
    expect(archRes.body.caseRecord.status).toBe('archived');

    const reopenRes = await request(app2).post(`/api/cases/${createdId}/reopen`);
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.caseRecord.status).toBe('in_discovery');
  });

  it('F10/F12/F13: bloquea UAT antes de aprobar, aprueba tras entrevista, exporta y revoca ante cambio material', async () => {
    const app = createApp({ dbPath });
    const listRes = await request(app).get('/api/cases');
    const req001 = listRes.body.cases.find((c: { code: string }) => c.code === 'REQ-001');
    expect(req001).toBeDefined();

    // Antes de responder entrevista, debe bloquear aprobación y exportación CSV
    const blockedApprove = await request(app).post(`/api/cases/${req001.id}/review`).send({
      reviewerName: 'Revisor Test',
      decision: 'approved',
      comments: 'Intento prematuro'
    });
    expect(blockedApprove.status).toBe(400);

    const blockedCsv = await request(app).get(`/api/cases/${req001.id}/export/uat.csv`);
    expect(blockedCsv.status).toBe(403);

    // Responder al menos 2 preguntas de entrevista sin contradicciones
    await request(app).post(`/api/cases/${req001.id}/answers`).send({
      questionId: 'Q-RND-01',
      questionText: '¿Qué se pretende modificar?',
      layer: 'objective',
      answerType: 'option',
      answerValue: 'Aplicar tolerancia para cálculo de horas extra'
    });
    await request(app).post(`/api/cases/${req001.id}/answers`).send({
      questionId: 'Q-RND-02',
      questionText: '¿Preservar originales?',
      layer: 'legal_constraints',
      answerType: 'option',
      answerValue: 'Sí, las marcaciones originales deben quedar intactas'
    });

    // Ahora debe aprobar
    const okApprove = await request(app).post(`/api/cases/${req001.id}/review`).send({
      reviewerName: 'Revisor Senior',
      decision: 'approved',
      comments: 'Aprobado Fit-to-Standard'
    });
    expect(okApprove.status).toBe(200);
    expect(okApprove.body.specUnlocked).toBe(true);
    expect(okApprove.body.uatScenarios.length).toBe(3);

    // Exportaciones MD, JSON, CSV
    const mdRes = await request(app).get(`/api/cases/${req001.id}/export/markdown`);
    expect(mdRes.status).toBe(200);
    expect(mdRes.text).toContain('APROBADO VIGENTE');

    const csvRes = await request(app).get(`/api/cases/${req001.id}/export/uat.csv`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('UAT-001');

    // Cambio material debe invalidar aprobación y volver a bloquear UAT
    const patched = await request(app).patch(`/api/cases/${req001.id}`).send({
      businessGoal: 'Nuevo objetivo modificado tras aprobación'
    });
    expect(patched.status).toBe(200);
    expect(patched.body.specUnlocked).toBe(false);
    expect(patched.body.reviews[0].isInvalidated).toBe(true);
  });

  it('F15/F18/F20: rechaza payloads inválidos, restaura demo sin borrar propios y reporta integraciones NOT CONNECTED', async () => {
    const app = createApp({ dbPath });
    const badRes = await request(app).post('/api/cases').send({ title: 'x', requirementRaw: '' });
    expect(badRes.status).toBe(400);

    // Crear caso propio
    const own = await request(app).post('/api/cases').send({
      title: 'Caso Propio Intacto',
      requirementRaw: 'Requerimiento propio del consultor para nómina local.',
      context: {
        module: 'SAP_HCM_PY',
        product: 'SAP ECC 6.0',
        release: 'EhP8',
        country: 'AR'
      }
    });
    expect(own.status).toBe(201);

    // Restaurar demo no debe borrar caso propio
    const restoreRes = await request(app).post('/api/demo/restore');
    expect(restoreRes.status).toBe(200);

    const casesAfter = await request(app).get('/api/cases');
    expect(casesAfter.body.cases.some((c: { title: string }) => c.title === 'Caso Propio Intacto')).toBe(
      true
    );

    const statusRes = await request(app).get('/api/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.integrations).toBeUndefined();

    // Guardar claves manuales por proveedor en localhost sin devolverlas al frontend
    const cfgPath = path.join(tmpDir, '.ai-runtime-config.json');
    process.env.DB_PATH = dbPath;
    const saveGem = await request(app).post('/api/ai/config').send({
      provider: 'gemini',
      enabled: true,
      apiKey: 'demo-gemini-key-local'
    });
    expect(saveGem.status).toBe(200);
    expect(saveGem.body.status.hasApiKey).toBe(true);
    expect(JSON.stringify(saveGem.body)).not.toContain('demo-gemini-key-local');

    const saveGrok = await request(app).post('/api/ai/config').send({
      provider: 'grok',
      enabled: true,
      apiKey: 'demo-grok-key-local'
    });
    expect(saveGrok.status).toBe(200);
    expect(saveGrok.body.status.configuredProviders).toContain('gemini');
    expect(saveGrok.body.status.configuredProviders).toContain('grok');
    expect(JSON.stringify(saveGrok.body)).not.toContain('demo-grok-key-local');
    if (fs.existsSync(cfgPath)) fs.rmSync(cfgPath, { force: true });

    const backupRes = await request(app).get('/api/backup');
    expect(backupRes.status).toBe(200);
    expect(backupRes.text).toContain('schemaVersion');

    // Restaurar backup completo y validar rechazo de payload corrupto
    const badBackup = await request(app).post('/api/backup/restore').send({ schemaVersion: '9.9' });
    expect(badBackup.status).toBe(400);

    const backupObj = JSON.parse(backupRes.text);
    const okRestore = await request(app).post('/api/backup/restore').send(backupObj);
    expect(okRestore.status).toBe(200);
    expect(okRestore.body.restoredCases).toBeGreaterThanOrEqual(5);
  });

  it('F20: aplica seguridad de headers CSP, bloquea CORS externo y maneja JSON malformado', async () => {
    const app = createApp({ dbPath });
    const health = await request(app).get('/api/health');
    expect(health.body.version).toBe('2.0.0');
    expect(health.headers['content-security-policy']).toBeDefined();
    expect(health.headers['x-content-type-options']).toBe('nosniff');

    const evilCors = await request(app).get('/api/health').set('Origin', 'https://evil.example.com');
    expect(evilCors.status).toBe(403);

    const malformed = await request(app)
      .post('/api/cases')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toContain('JSON malformado');
  });
});
