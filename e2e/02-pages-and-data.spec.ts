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

test.describe('Chargement des écrans, correspondance API et absence d’erreurs', () => {
  test('Toutes les pages EXPLORER chargent sans erreur console ni erreur backend, données cohérentes avec API', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedApiCalls: string[] = [];
    const openMeteoDirectCalls: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      const url = res.url();
      if (url.includes('open-meteo.com')) openMeteoDirectCalls.push(`${res.status()} ${url}`);
      if (url.includes('localhost:8080/api') && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${url}`);
      }
    });

    await loginAs(page, 'EXPLORER');

    // Compare Dashboard against /api/expedition/current
    const expData = await page.evaluate(async () => {
      const tok = sessionStorage.getItem('explorer_auth_token');
      const r = await fetch('http://localhost:8080/api/expedition/current', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      return r.json();
    });
    await expect(page.locator('#main-content')).toContainText(expData.name);

    const routes = [
      '/dashboard',
      '/map',
      '/weather',
      '/health',
      '/vigilance',
      '/alerts',
      '/resources',
      '/outings',
      '/robots',
      '/settings',
    ];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForTimeout(600);
      if (route === '/weather') {
        const refreshBtn = page.getByRole('button', { name: /Actualiser Open-Meteo/i });
        if (await refreshBtn.isVisible().catch(() => false)) {
          await refreshBtn.click();
          await page.waitForTimeout(1200);
        }
      }
      const bodyText = await page.locator('#main-content').innerText();
      expect(bodyText, `Route ${route} should have meaningful content`).not.toContain('undefined');
      expect(bodyText, `Route ${route} should not render NaN`).not.toMatch(/\bNaN\b/);
    }

    // 404 route check
    await page.goto('/route-qui-nexiste-pas');
    await page.waitForURL('**/404');
    await expect(page.locator('#main-content')).toContainText(/404|introuvable/i);

    test.info().annotations.push({
      type: 'open-meteo-direct-calls',
      description: String(openMeteoDirectCalls.length),
    });

    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(failedApiCalls, `Failed API calls: ${failedApiCalls.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('Vérification des écrans REMOTE_OPERATOR (/remote) et ADMIN (/demo)', async ({ page }) => {
    const failedApiCalls: string[] = [];
    page.on('response', (res) => {
      if (res.url().includes('localhost:8080/api') && res.status() >= 400) {
        failedApiCalls.push(`${res.status()} ${res.request().method()} ${res.url()}`);
      }
    });

    await loginAs(page, 'REMOTE_OPERATOR');
    await expect(page.locator('#main-content')).toContainText('Santé (LECTURE SEULE)');
    await expect(page.locator('#main-content')).toContainText('Messagerie QG ↔ Explorateur');

    // Logout & login ADMIN -> /demo
    await page.getByRole('button', { name: 'Menu utilisateur' }).click();
    await page.getByRole('menuitem', { name: /Se déconnecter/i }).click();
    await page.waitForURL('**/login');

    await loginAs(page, 'ADMIN');
    await page.goto('/demo');
    await expect(page.locator('#main-content')).toContainText('Panneau de scénarios de démo');
    expect(failedApiCalls).toEqual([]);
  });
});
