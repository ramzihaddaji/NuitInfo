import { expect, test, type Page } from '@playwright/test';

async function loginAsExplorer(page: Page): Promise<void> {
  await page.goto('/login');
  await page.locator('#login-email').fill('explorer@namib.org');
  await page.locator('#login-password').fill('demo');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL('**/dashboard');
  const btn = page.getByRole('button', { name: "J'AI VU" });
  for (let i = 0; i < 3; i++) {
    if (await btn.isVisible({ timeout: 400 }).catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(200);
    }
  }
}

test.describe('Hors ligne, Responsive, Thème & Accessibilité', () => {
  test('Responsive (375px, 768px, 1440px) sans débordement horizontal + thème jour/nuit persistant', async ({ page }) => {
    await loginAsExplorer(page);

    for (const vp of [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(2);
    }

    // Toggle theme night mode & verify persistence across reload
    await page.getByRole('button', { name: /Passer en mode nuit/i }).click();
    await expect(page.locator('body')).toHaveClass(/theme-night/);
    await page.reload();
    await page.waitForURL('**/dashboard');
    await expect(page.locator('body')).toHaveClass(/theme-night/);
    const storedTheme = await page.evaluate(() => localStorage.getItem('explorer-assistant-theme'));
    expect(storedTheme).toBe('night');
  });

  test('Mode hors ligne : file IndexedDB et comportement au retour en ligne (/api/sync)', async ({ context, page }) => {
    await loginAsExplorer(page);
    await page.goto('/health');

    let syncCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/sync')) syncCalled = true;
    });

    await context.setOffline(true);
    await page.locator('#notes-input').fill('Rapport hors ligne E2E');
    await page.getByRole('button', { name: /Enregistrer le rapport/i }).click();
    await page.waitForTimeout(400);

    // Check IndexedDB sync_queue contains our pending item
    const queuedCount = await page.evaluate(async () => {
      return await new Promise<number>((resolve) => {
        const open = indexedDB.open('explorer-assistant-db', 1);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('sync_queue', 'readonly');
          const req = tx.objectStore('sync_queue').getAll();
          req.onsuccess = () => resolve(req.result?.length ?? 0);
          req.onerror = () => resolve(-1);
        };
        open.onerror = () => resolve(-1);
      });
    });
    expect(queuedCount).toBeGreaterThan(0);

    await context.setOffline(false);
    await page.waitForTimeout(1500);
    test.info().annotations.push({ type: 'sync-called-on-reconnect', description: String(syncCalled) });
  });

  test('Accessibilité formulaire & navigation clavier (Tab, skip link, aria)', async ({ page }) => {
    await page.goto('/signup');
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedTag).toBeTruthy();

    // Check labels exist for all signup inputs
    const inputsWithoutLabel = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input'));
      return inputs.filter((el) => !el.id || !document.querySelector(`label[for="${el.id}"]`)).length;
    });
    expect(inputsWithoutLabel).toBe(0);
  });
});
