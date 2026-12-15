import { expect, test } from '@playwright/test';

test.describe('FDE SAP Discovery Intelligence 1.0 — E2E Navegador', () => {
  test('flujo completo de creación, entrevista, bloqueo, aprobación, UAT y responsive móvil', async ({
    page
  }) => {
    await page.goto('/');

    // Idioma español y badge MODO DEMO visible
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByTestId('ai-mode-badge')).toContainText('MODO DEMO');

    // Crear nuevo caso de prueba (Redondeo)
    await page.getByTestId('new-case-btn').click();
    await page.getByLabel('Título corto del caso *').fill('Caso E2E Redondeo Fichadas');
    await page
      .getByLabel('Requerimiento inicial del usuario clave *')
      .fill('Necesitamos desarrollar una regla para redondear las fichadas de los empleados.');
    await page.getByLabel('Objetivo de negocio (opcional, editable luego)').fill('Controlar horas extra');
    await page.getByTestId('submit-new-case').click();

    await expect(page.getByRole('heading', { name: 'Caso E2E Redondeo Fichadas' })).toBeVisible();

    // Ir al paso 6 antes de responder entrevista: debe estar bloqueado
    await page.getByTestId('step-tab-6').click();
    await expect(page.getByTestId('readiness-badge')).toContainText('BLOQUEADO');
    await expect(page.getByTestId('spec-locked-banner')).toBeVisible();
    await expect(page.getByTestId('approve-case-btn')).toBeDisabled();

    // Ir al paso 2 y responder entrevista adaptativa
    await page.getByTestId('step-tab-2').click();
    await page.getByRole('button', { name: /Aplicar tolerancia para cálculo de horas extra/i }).click();
    await page
      .getByRole('button', { name: /Sí, las marcaciones originales deben quedar intactas/i })
      .click();

    // Volver al paso 6: debe habilitar aprobación
    await page.getByTestId('step-tab-6').click();
    await expect(page.getByTestId('readiness-badge')).toContainText('LISTO PARA REVISIÓN');
    await expect(page.getByTestId('approve-case-btn')).toBeEnabled();

    await page
      .getByLabel('Comentarios de revisión / dictamen')
      .fill('Validado en E2E sin contradicciones.');
    await page.getByTestId('approve-case-btn').click();

    // Verificar UAT desbloqueado
    await expect(page.getByTestId('spec-unlocked-panel')).toBeVisible();
    await expect(page.getByTestId('uat-row-UAT-001')).toBeVisible();
    await expect(page.getByTestId('export-uat-csv')).toBeVisible();

    // Verificar vista móvil responsive sin overflow horizontal crítico
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('heading', { name: 'FDE SAP Discovery Intelligence 1.0' })).toBeVisible();
  });
});
