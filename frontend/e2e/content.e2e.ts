import { expect, test } from '@playwright/test';
import { ADMIN, API, loginByUi, registerByApi, watchForFailures } from './support';

test.describe('Contenido automático (HU138)', () => {
  test('el panel dice qué necesita cada red y comprueba la clave de Claude', async ({ page }) => {
    const failures = watchForFailures(page);
    await loginByUi(page, ADMIN.email, ADMIN.password);
    await expect(page).toHaveURL(/\/admin\/tenants/);
    await page.goto('/admin/contenido');

    await page.locator('[data-test="tab-redes"]').click();
    await expect(page.locator('[data-test="requirements-linkedin"]')).toContainText('Community Management API');
    await expect(page.locator('[data-test="check-linkedin"]')).toHaveCount(0);

    await page.locator('[data-test="tab-config"]').click();
    await page.locator('[data-test="check-ai"]').click();
    // El entorno e2e no tiene claves reales: debe decirlo, sin llamar a Claude.
    await expect(page.locator('[data-test="ai-result"]')).toContainText('Falta CLAUDE_API_KEY');
    expect(failures).toEqual([]);
  });

  test('una empresa no puede usar las comprobaciones', async ({ request }) => {
    const account = await registerByApi(request);
    const login = await request.post(`${API}/auth/login`, { data: { email: account.email, password: account.password } });
    const { access_token } = (await login.json()) as { access_token: string };
    for (const path of ['ai-check', 'channels/tiktok/check', 'pieces/64b000000000000000000000/verify']) {
      const res = await request.post(`${API}/admin/content/${path}`, { headers: { Authorization: `Bearer ${access_token}` } });
      expect(res.status(), path).toBe(403);
    }
  });
});
