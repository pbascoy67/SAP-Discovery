import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/server/app.js';
import { closeDatabase } from '../../src/server/db/database.js';

const CHARS_ES = 'á é í ó ú ü ñ Á É Í Ó Ú Ü Ñ ¿ ¡ € °';
const TEXT_ES = `Configuración estándar de nómina única para el próximo ciclo (${CHARS_ES})`;
const TEXT_EN = 'Payroll configuration & overtime tolerance rules (€ 150.00 / 37.5°)';
const TEXT_PT = 'Configuração padrão de folha de pagamento e férias para o próximo mês (ação)';

describe('Integridad UTF-8 extremo a extremo (ES / EN / PT)', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-utf8-'));
    dbPath = path.join(tmpDir, 'utf8.db');
  });

  afterEach(() => {
    closeDatabase();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('preserva caracteres especiales y textos ES/EN/PT en creación, edición, reinicio, exportaciones y backup/restore', async () => {
    const app1 = createApp({ dbPath });

    // 1. Creación
    const createRes = await request(app1)
      .post('/api/cases')
      .set('Content-Type', 'application/json; charset=utf-8')
      .send({
        title: `Caso UTF-8: ${CHARS_ES}`,
        requirementRaw: `${TEXT_ES}. ${TEXT_EN}. ${TEXT_PT}`,
        businessGoal: `Objetivo: ${TEXT_PT}`,
        context: {
          module: 'SAP_HCM_PY',
          product: 'SAP S/4HANA HCM',
          release: '2023',
          country: 'España / Argentina / Brasil',
          process: 'Cálculo estándar',
          knownConfig: 'T512W',
          scope: 'Nómina',
          stakeholders: 'RRHH',
          constraints: 'Normativa €',
          unknowns: []
        }
      });

    expect(createRes.status).toBe(201);
    const id = createRes.body.caseRecord.id;
    expect(createRes.body.caseRecord.title).toContain(CHARS_ES);
    expect(createRes.body.caseRecord.requirementRaw).toContain(TEXT_PT);

    // 2. Edición
    const patchRes = await request(app1)
      .patch(`/api/cases/${id}`)
      .send({
        businessGoal: `Editado: ${TEXT_ES}`
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.caseRecord.businessGoal).toContain(CHARS_ES);

    // 3. Simular reinicio de servidor y SQLite
    closeDatabase();
    const app2 = createApp({ dbPath });
    const getRes = await request(app2).get(`/api/cases/${id}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.caseRecord.title).toContain(CHARS_ES);
    expect(getRes.body.caseRecord.requirementRaw).toContain(TEXT_EN);
    expect(getRes.body.caseRecord.requirementRaw).toContain(TEXT_PT);
    expect(getRes.body.caseRecord.businessGoal).toContain(CHARS_ES);

    // 4. Completar entrevista y aprobar para probar exportación CSV UTF-8 con BOM
    await request(app2).post(`/api/cases/${id}/answers`).send({
      questionId: 'Q-GEN-01',
      questionText: '¿Impacto?',
      layer: 'objective',
      answerType: 'option',
      answerValue: 'Retrabajo manual significativo en cada ciclo'
    });
    await request(app2).post(`/api/cases/${id}/answers`).send({
      questionId: 'Q-TRV-PAY',
      questionText: '¿Nómina?',
      layer: 'integration_impact',
      answerType: 'option',
      answerValue: 'Impacta nómina solo hacia adelante (sin retroactividad)'
    });
    const appRes = await request(app2).post(`/api/cases/${id}/review`).send({
      reviewerName: 'Revisor Ñandú Ü',
      decision: 'approved',
      comments: `Aprobado con ${CHARS_ES}`
    });
    expect(appRes.status).toBe(200);

    // 5. Exportaciones MD, JSON, CSV
    const mdRes = await request(app2).get(`/api/cases/${id}/export/markdown`);
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers['content-type']).toContain('charset=utf-8');
    expect(mdRes.text).toContain(CHARS_ES);
    expect(mdRes.text).not.toContain('\uFFFD');

    const jsonRes = await request(app2).get(`/api/cases/${id}/export/json`);
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.text).toContain(CHARS_ES);

    const csvRes = await request(app2).get(`/api/cases/${id}/export/uat.csv`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text.startsWith('\uFEFF')).toBe(true);
    expect(csvRes.text).not.toContain('\uFFFD');

    // 6. Backup y restauración
    const backupRes = await request(app2).get('/api/backup');
    expect(backupRes.status).toBe(200);
    const backupObj = JSON.parse(backupRes.text);
    const restoreRes = await request(app2).post('/api/backup/restore').send(backupObj);
    expect(restoreRes.status).toBe(200);

    const afterRestore = await request(app2).get(`/api/cases/${id}`);
    expect(afterRestore.body.caseRecord.title).toContain(CHARS_ES);
  });

  it('rechaza payloads entrantes que contengan carácter corrupto U+FFFD', async () => {
    const app = createApp({ dbPath });
    const badRes = await request(app)
      .post('/api/cases')
      .send({
        title: 'Caso corrupto configuraci\uFFFDn',
        requirementRaw: 'Requerimiento con n\uFFFDmina rota',
        context: {
          module: 'SAP_HCM_PY',
          product: 'SAP',
          release: '2023',
          country: 'AR'
        }
      });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toContain('U+FFFD');
  });
});
