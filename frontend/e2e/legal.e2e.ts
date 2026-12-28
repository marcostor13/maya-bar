import { test, expect } from '@playwright/test';
import { ADMIN, loginByUi } from './support';

/** HU136: del aviso en la portada a la hoja registrada y su respuesta. */
test('Libro de Reclamaciones: registrar, imprimir y verlo en el panel', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer [data-test="libro"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Libro de Reclamaciones' })).toBeVisible();
  // Al cambiar de página se empieza arriba, no donde estaba el pie.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.getByRole('button', { name: 'Enviar hoja' }).click();
  await expect(page.locator('main [role="alert"]')).toHaveText('Escribe tu nombre completo');

  await page.locator('[name="name"]').fill('Ana Pérez');
  await page.locator('[name="docNumber"]').fill('45678912');
  await page.locator('[name="address"]').fill('Jr. Lima 123');
  await page.locator('[name="email"]').fill('ana@e2e.test');
  await page.locator('[name="amount"]').fill('293.82');
  await page.locator('[name="goodDescription"]').fill('Plan Crece mensual');
  await page.locator('[name="detail"]').fill('Me cobraron dos veces.');
  await page.locator('[name="request"]').fill('Devolución del segundo cobro.');
  await page.locator('[name="accepted"]').check();
  await page.getByRole('button', { name: 'Enviar hoja' }).click();
  const done = page.locator('[data-test="registrada"]');
  await expect(done).toContainText(/N\.º 0000000\d\d-\d{4} registrada/);
  const code = /\d{9}-\d{4}/.exec((await done.textContent())!)![0];

  // Impresión: solo la hoja, sin cabecera, pie ni botones.
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('app-complaint-sheet')).toBeVisible();
  await expect(page.locator('app-site-header')).toBeHidden();
  await expect(page.locator('app-site-footer')).toBeHidden();
  await expect(done).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  await loginByUi(page, ADMIN.email, ADMIN.password);
  await expect(page).toHaveURL(/\/admin/);
  await page.goto('/admin/reclamaciones');
  await page.locator(`[data-hoja="${code}"]`).getByRole('button', { name: 'Responder' }).click();
  await page.locator('#cmp-response').fill('Ya devolvimos el segundo cobro.');
  await page.getByRole('button', { name: 'Enviar respuesta' }).click();
  await page.locator('app-confirm').getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.locator(`[data-hoja="${code}"]`)).toHaveCount(0);
  await page.getByRole('radio', { name: 'Respondidas' }).click();
  await expect(page.locator(`[data-hoja="${code}"]`)).toBeVisible();
});

test('Precios: el primer pago coincide con el del checkout', async ({ page }) => {
  await page.goto('/precios');
  await page.getByRole('button', { name: 'Soles' }).click();
  for (const period of ['Mensual', 'Anual']) {
    await page.goto('/precios');
    await page.getByRole('button', { name: period }).click();
    // El enlace y el importe se pintan juntos: sin esperar se leía el periodo anterior.
    const buy = page.locator('a[data-setup]');
    await expect(buy).toHaveAttribute('href', new RegExp(`periodo=${period.toLowerCase()}`));
    await expect(buy).toHaveAttribute('href', /moneda=PEN/);
    const today = (await page.locator('[data-test="hoy"]').textContent())!.replace(/[^\d,]/g, '').replace(',', '.');
    await buy.click();
    await expect(page.locator('[data-testid="due-today"]')).toContainText(/\d/);
    const checkout = (await page.locator('[data-testid="due-today"]').textContent())!.replace(/[^\d.]/g, '').replace(/\.(?=\d{3})/g, '');
    expect(Number(checkout)).toBeCloseTo(Number(today), 2);
  }
});
