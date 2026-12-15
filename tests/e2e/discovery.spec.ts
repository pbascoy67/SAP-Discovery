import { expect, test } from '@playwright/test';

test.describe('FDE SAP Discovery Intelligence 2.0 — E2E Críticos, Negativos y Responsive', () => {
  test('flujo crítico completo: Command Center, creación, bloqueo, entrevista, Studios, aprobación, UAT, invalidación y tema', async ({
    page
  }) => {
    await page.goto('/');

    // 1. Verificar inicio en Discovery Command Center (no abre caso automáticamente)
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByTestId('ai-mode-badge')).toContainText('MODO DEMO');
    await expect(page.getByTestId('command-center')).toBeVisible();

    // Probar toggle Modo Oscuro / Modo Claro
    await page.getByTestId('theme-toggle-btn').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByTestId('theme-toggle-btn').click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // 2. Crear nuevo caso desde sidebar
    await page.getByTestId('new-case-btn').click();
    await page.getByLabel('Título corto del caso *').fill('Caso E2E 2.0 Redondeo');
    await page
      .getByLabel('Requerimiento inicial del usuario clave *')
      .fill('Necesitamos desarrollar una regla para redondear las fichadas de los empleados.');
    await page.getByLabel('Objetivo de negocio (opcional, editable luego)').fill('Controlar horas extra');
    await page.getByTestId('submit-new-case').click();

    await expect(page.getByRole('heading', { level: 2, name: 'Caso E2E 2.0 Redondeo' })).toBeVisible();

    // 3. Verificar bloqueo en Specification Studio y UAT Intelligence antes de entrevista
    await page.getByTestId('studio-tab-spec').click();
    await expect(page.getByTestId('readiness-badge')).toContainText('BLOQUEADO');
    await expect(page.getByTestId('spec-locked-banner')).toBeVisible();
    await expect(page.getByTestId('approve-case-btn')).toBeDisabled();

    await page.getByTestId('studio-tab-uat').click();
    await expect(page.getByTestId('uat-locked-panel')).toBeVisible();

    // 4. Responder entrevista adaptativa en Discovery & XY
    await page.getByTestId('studio-tab-discovery').click();
    await page.getByRole('button', { name: /Aplicar tolerancia para cálculo de horas extra/i }).click();
    await page
      .getByRole('button', { name: /Sí, las marcaciones originales deben quedar intactas/i })
      .click();

    // Revisar Decision Studio
    await page.getByTestId('studio-tab-decision').click();
    await expect(page.getByTestId('decision-studio')).toBeVisible();

    // 5. Aprobar en Specification Studio y verificar UAT Intelligence desbloqueado
    await page.getByTestId('studio-tab-spec').click();
    await expect(page.getByTestId('readiness-badge')).toContainText('LISTO PARA REVISIÓN');
    await expect(page.getByTestId('approve-case-btn')).toBeEnabled();
    await page.getByLabel('Comentarios de revisión / dictamen').fill('Validado en E2E 2.0');
    await page.getByTestId('approve-case-btn').click();

    await expect(page.getByTestId('spec-unlocked-panel')).toBeVisible();
    await page.getByTestId('studio-tab-uat').click();
    await expect(page.getByTestId('uat-intelligence')).toBeVisible();
    await expect(page.getByTestId('uat-row-UAT-001')).toBeVisible();
    await expect(page.getByTestId('export-uat-csv')).toBeVisible();

    // 6. Flujo negativo: editar requerimiento material invalida aprobación y bloquea UAT
    await page.getByTestId('studio-tab-discovery').click();
    await page
      .getByLabel(/Requerimiento original/i)
      .fill('Necesitamos desarrollar una regla para redondear fichadas y cambiar horario.');
    await page.getByTestId('save-step1-btn').click();

    await page.getByTestId('studio-tab-spec').click();
    await expect(page.getByTestId('spec-locked-banner')).toBeVisible();
    await expect(page.getByText(/INVALIDADA/i)).toBeVisible();

    // 7. Archivar con confirmación inline y reabrir
    await page.getByTestId('archive-case-btn').click();
    await page.getByTestId('confirm-archive-btn').click();
    await expect(page.getByTestId('case-status-badge')).toContainText('ARCHIVED');
    await page.getByTestId('reopen-case-btn').click();
    await expect(page.getByTestId('case-status-badge')).toContainText('IN_DISCOVERY');
  });

  test('flujo negativo: contradicción crítica bloquea aprobación + validación en 5 resoluciones', async ({
    page
  }) => {
    await page.goto('/');
    await page.getByTestId('new-case-btn').click();
    await page.getByLabel('Título corto del caso *').fill('Caso E2E Contradicción 2.0');
    await page
      .getByLabel('Requerimiento inicial del usuario clave *')
      .fill('Necesitamos desarrollar una regla para redondear las fichadas de los empleados.');
    await page.getByTestId('submit-new-case').click();

    await page.getByRole('button', { name: /Alterar la hora de fichada registrada/i }).click();
    await page
      .getByRole('button', { name: /Sí, las marcaciones originales deben quedar intactas/i })
      .click();

    await expect(page.getByText(/Contradicción crítica/i)).toBeVisible();
    await page.getByTestId('studio-tab-spec').click();
    await expect(page.getByTestId('readiness-badge')).toContainText('BLOQUEADO');
    await expect(page.getByTestId('critical-blockers')).toContainText('RD-04');
    await expect(page.getByTestId('approve-case-btn')).toBeDisabled();

    // Validar 5 resoluciones sin overflow horizontal crítico
    for (const vp of [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 }
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(4);
    }
  });
});
