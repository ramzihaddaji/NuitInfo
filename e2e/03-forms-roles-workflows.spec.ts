import { expect, test, type Page } from '@playwright/test';

async function loginAs(page: Page, role: 'EXPLORER' | 'REMOTE_OPERATOR' | 'ADMIN'): Promise<void> {
  const emails = {
    EXPLORER: 'explorer@namib.org',
    REMOTE_OPERATOR: 'operator@namib.org',
    ADMIN: 'admin@namib.org',
  };
  await page.goto('/login');
  await page.locator('#login-email').fill(emails[role]);
  await page.locator('#login-password').fill('demo');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL(role === 'REMOTE_OPERATOR' ? '**/remote' : '**/dashboard');
  const btn = page.getByRole('button', { name: "J'AI VU" });
  for (let i = 0; i < 3; i++) {
    if (await btn.isVisible({ timeout: 400 }).catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(200);
    }
  }
}

test.describe('Formulaires, Rôles & Parcours multi-rôles', () => {
  test('Sorties & Tâches : blocage chaleur 45°C, création tâche + caractères spéciaux + suppression', async ({ page }) => {
    await loginAs(page, 'EXPLORER');
    await page.goto('/outings');

    // Step 1 -> set temp >= 45 -> Step 3 -> Démarrer disabled
    await page.locator('#outing-title').fill('Sortie 🏜️ <script>test</script>');
    await page.locator('#outing-temp').fill('46');
    await page.getByRole('button', { name: 'Étape 3' }).click();
    await expect(page.getByText(/départ bloqué/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Démarrer la sortie' })).toBeDisabled();

    // Reporter la sortie works and persists via POST /api/outings
    const postOuting = page.waitForResponse((r) => r.url().includes('/api/outings') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Reporter la sortie/i }).click();
    const res = await postOuting;
    expect(res.status()).toBe(201);
    await expect(page.locator('#main-content')).toContainText('Sortie 🏜️ <script>test</script>');

    // Tasks tab: create, complete, delete
    await page.getByRole('button', { name: /Tâches planifiées/i }).click();
    const addBtn = page.getByRole('button', { name: 'Ajouter' });
    await expect(addBtn).toBeDisabled(); // title < 3 chars

    const uniqueTaskTitle = `Tâche E2E ${Date.now()} 💧`;
    await page.locator('#new-task-title').fill(uniqueTaskTitle);
    const postTask = page.waitForResponse((r) => r.url().includes('/api/tasks') && r.request().method() === 'POST');
    await addBtn.click();
    expect((await postTask).status()).toBe(201);
    await expect(page.locator('#new-task-title')).toHaveValue('');
    await expect(page.locator('#main-content')).toContainText(uniqueTaskTitle);

    // Delete created task
    const taskCard = page.locator('article', { hasText: uniqueTaskTitle });
    const delResp = page.waitForResponse((r) => r.url().includes('/api/tasks/') && r.request().method() === 'DELETE');
    await taskCard.getByRole('button', { name: 'Supprimer la tâche' }).click();
    expect((await delResp).status()).toBe(204);
    await expect(page.locator('#main-content')).not.toContainText(uniqueTaskTitle);
  });

  test('Ressources : sélection par défaut & consommation', async ({ page }) => {
    await loginAs(page, 'EXPLORER');
    await page.goto('/resources');
    await page.waitForTimeout(400);

    const selectedVal = await page.locator('#res-select').inputValue();
    test.info().annotations.push({ type: 'resources-default-select-value', description: selectedVal || '(empty)' });

    // Select first option explicitly so we can test over-stock & valid consume
    const firstOptVal = await page.locator('#res-select option').first().getAttribute('value');
    if (firstOptVal) {
      await page.locator('#res-select').selectOption(firstOptVal);
      await page.locator('#res-amount').fill('9999');
      await page.getByRole('button', { name: 'Valider la consommation' }).click();
      await expect(page.getByText(/stock disponible/i)).toBeVisible();

      await page.locator('#res-amount').fill('0.5');
      const consumeResp = page.waitForResponse((r) => r.url().includes('/consume') && r.request().method() === 'POST');
      await page.getByRole('button', { name: 'Valider la consommation' }).click();
      expect((await consumeResp).status()).toBe(200);
    }
  });

  test('Santé & Robots QrX16 assistance', async ({ page }) => {
    await loginAs(page, 'EXPLORER');

    // Health report
    await page.goto('/health');
    await page.locator('#symptoms-input').fill('fatigue, soif');
    await page.locator('#notes-input').fill('Note E2E');
    const healthResp = page.waitForResponse((r) => r.url().includes('/api/health/measurements') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Enregistrer le rapport/i }).click();
    expect((await healthResp).status()).toBe(201);
    await expect(page.locator('#main-content')).toContainText('Note E2E');

    // Robots QrX16 2-step assist
    await page.goto('/robots');
    await page.getByRole('button', { name: /Demander l'assistance \(QrX16\)/i }).click();
    const assistResp = page.waitForResponse((r) => r.url().includes('/api/robots/QrX16/assist') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Confirmer l'appel QrX16/i }).click();
    expect((await assistResp).status()).toBe(200);
    await expect(page.locator('#main-content')).toContainText('Acceptée par QrX16');
  });

  test('Contrôle des rôles : routes visibles/masquées et redirection accès direct URL', async ({ page }) => {
    // EXPLORER cannot see QG or Démo, and direct URL redirects to /dashboard
    await loginAs(page, 'EXPLORER');
    await expect(page.locator('aside nav a[href="/remote"]')).toHaveCount(0);
    await expect(page.locator('aside nav a[href="/demo"]')).toHaveCount(0);
    await page.goto('/remote');
    await page.waitForURL('**/dashboard');
    await page.goto('/demo');
    await page.waitForURL('**/dashboard');

    await page.getByRole('button', { name: 'Menu utilisateur' }).click();
    await page.getByRole('menuitem', { name: /Se déconnecter/i }).click();
    await page.waitForURL('**/login');

    // REMOTE_OPERATOR sees QG, not Démo, and /demo redirects
    await loginAs(page, 'REMOTE_OPERATOR');
    await expect(page.locator('aside nav a[href="/remote"]')).toHaveCount(1);
    await expect(page.locator('aside nav a[href="/demo"]')).toHaveCount(0);
    await page.goto('/demo');
    await page.waitForURL('**/dashboard');
  });

  test('Parcours multi-rôles : EXPLORER déclenche SOS, REMOTE_OPERATOR acquitte dans un 2e contexte', async ({ browser }) => {
    const ctxExplorer = await browser.newContext();
    const ctxOperator = await browser.newContext();
    const explorerPage = await ctxExplorer.newPage();
    const operatorPage = await ctxOperator.newPage();

    try {
      await loginAs(explorerPage, 'EXPLORER');
      await loginAs(operatorPage, 'REMOTE_OPERATOR');

      // Explorer triggers SOS
      await explorerPage.goto('/alerts');
      await explorerPage.getByRole('button', { name: '1. Préparer SOS' }).click();
      const sosCreate = explorerPage.waitForResponse((r) => r.url().includes('/api/emergencies/sos') && r.request().method() === 'POST');
      await explorerPage.getByRole('button', { name: /CONFIRMER L'ENVOI SOS/i }).click();
      expect((await sosCreate).status()).toBe(201);
      await expect(explorerPage.locator('#main-content')).toContainText('3. Transmis');

      // Operator refreshes /remote, acknowledges the critical alert modal triggered by SOS, then acknowledges SOS
      await operatorPage.reload();
      await operatorPage.waitForURL('**/remote');
      const modalAckBtn = operatorPage.getByRole('button', { name: "J'AI VU" });
      if (await modalAckBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await modalAckBtn.click();
        await operatorPage.waitForTimeout(300);
      }
      const ackBtn = operatorPage.getByRole('button', { name: 'Acquitter SOS depuis le QG' });
      await expect(ackBtn).toBeVisible();
      const sosAck = operatorPage.waitForResponse((r) => r.url().includes('/acknowledge') && r.request().method() === 'PATCH');
      await ackBtn.click();
      expect((await sosAck).status()).toBe(200);
      await expect(operatorPage.locator('#main-content')).toContainText('ACKNOWLEDGED');

      // Check if explorer sees ACKNOWLEDGED without reload (STOMP) vs after reload
      await explorerPage.waitForTimeout(1500);
      const liveUpdated = await explorerPage.locator('#main-content').innerText();
      const sawWithoutReload = liveUpdated.includes('ACKNOWLEDGED');
      test.info().annotations.push({ type: 'stomp-realtime-ack-visible', description: String(sawWithoutReload) });
    } finally {
      await ctxExplorer.close();
      await ctxOperator.close();
    }
  });
});
