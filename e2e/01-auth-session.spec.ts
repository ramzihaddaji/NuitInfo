import { expect, test, type Page } from '@playwright/test';

async function dismissCriticalModalIfPresent(page: Page): Promise<void> {
  const btn = page.getByRole('button', { name: "J'AI VU" });
  for (let i = 0; i < 3; i++) {
    if (await btn.isVisible({ timeout: 500 }).catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(250);
    } else {
      break;
    }
  }
}

test.describe('Authentification, Inscription & Session', () => {
  test('Login invalide (401), login démo EXPLORER, rechargement, logout et retour arrière', async ({ page }) => {
    // 1. Bad credentials
    await page.goto('/login');
    await page.locator('#login-email').fill('explorer@namib.org');
    await page.locator('#login-password').fill('wrongpass');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByText('Identifiants invalides ou serveur indisponible.')).toBeVisible();

    // 2. Successful login via EXPLORER form
    await page.locator('#login-email').fill('explorer@namib.org');
    await page.locator('#login-password').fill('demo');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await page.waitForURL('**/dashboard');
    await dismissCriticalModalIfPresent(page);

    const tokenBeforeReload = await page.evaluate(() => sessionStorage.getItem('explorer_auth_token'));
    expect(tokenBeforeReload).toBeTruthy();

    // 3. Reload keeps session
    const meRequests: number[] = [];
    page.on('response', (res) => {
      if (res.url().includes('/api/auth/me')) meRequests.push(res.status());
    });
    await page.reload();
    await page.waitForURL('**/dashboard');
    await dismissCriticalModalIfPresent(page);
    const tokenAfterReload = await page.evaluate(() => sessionStorage.getItem('explorer_auth_token'));
    expect(tokenAfterReload).toBe(tokenBeforeReload);
    // Note: observe whether /api/auth/me is called on reload
    test.info().annotations.push({ type: 'me-calls-on-reload', description: String(meRequests.length) });

    // 4. guestGuard redirects authenticated user away from /login and /signup
    await page.goto('/login');
    await page.waitForURL('**/dashboard');
    await page.goto('/signup');
    await page.waitForURL('**/dashboard');

    // 5. Logout clears sessionStorage and prevents back-navigation into cockpit
    await page.getByRole('button', { name: 'Menu utilisateur' }).click();
    await page.getByRole('menuitem', { name: /Se déconnecter/i }).click();
    await page.waitForURL('**/login');

    const tokenAfterLogout = await page.evaluate(() => sessionStorage.getItem('explorer_auth_token'));
    expect(tokenAfterLogout).toBeNull();

    await page.goBack();
    await page.waitForURL('**/login');
  });

  test('Expiration du token en cours de session (401 -> redirection login)', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#login-email').fill('explorer@namib.org');
    await page.locator('#login-password').fill('demo');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await page.waitForURL('**/dashboard');
    await dismissCriticalModalIfPresent(page);

    // Corrupt token in sessionStorage and trigger an API call
    await page.evaluate(() => sessionStorage.setItem('explorer_auth_token', 'tampered.invalid.jwt'));
    await page.reload();
    await page.waitForURL('**/login');
    const tokenCleared = await page.evaluate(() => sessionStorage.getItem('explorer_auth_token'));
    expect(tokenCleared).toBeNull();
  });

  test('Signup : validations, double-clic unique, 409 email existant, succès -> dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: /Créer un compte/i }).click();
    await page.waitForURL('**/signup');

    // Empty submission
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Veuillez saisir votre nom complet.')).toBeVisible();
    await expect(page.getByText('Veuillez saisir une adresse email valide.')).toBeVisible();

    // Password mismatch
    await page.locator('#signup-display-name').fill('Nadia Test');
    await page.locator('#signup-email').fill('nadia.mismatch@namib.org');
    await page.locator('#signup-password').fill('Password123!');
    await page.locator('#signup-confirm-password').fill('Password999!');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Les mots de passe ne correspondent pas.')).toBeVisible();

    // 409 Conflict with existing email
    await page.locator('#signup-email').fill('explorer@namib.org');
    await page.locator('#signup-confirm-password').fill('Password123!');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Cet email est déjà utilisé')).toBeVisible();

    // Valid signup + double-click should only trigger 1 register call
    let registerCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register') && req.method() === 'POST') {
        registerCalls++;
      }
    });
    const uniqueEmail = `e2e.user.${Date.now()}@namib.org`;
    await page.locator('#signup-email').fill(uniqueEmail);
    const submitBtn = page.getByRole('button', { name: 'Créer mon compte' });
    await submitBtn.dblclick();
    await page.waitForURL('**/dashboard');
    await dismissCriticalModalIfPresent(page);

    expect(registerCalls).toBe(1);
    const storedUser = await page.evaluate(() => JSON.parse(sessionStorage.getItem('explorer_auth_user') || '{}'));
    expect(storedUser.role).toBe('EXPLORER');
    expect(storedUser.email).toBe(uniqueEmail);
  });
});
