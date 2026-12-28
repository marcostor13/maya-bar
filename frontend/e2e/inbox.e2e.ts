import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { API, loginByUi, registerByApi, watchForFailures, type Account } from './support';

/**
 * Los chats entran por los webhooks de WhatsApp/Instagram, que en e2e no
 * existen: se siembran directamente en la Mongo en memoria del backend e2e
 * (que deja su URI en un archivo temporal al arrancar).
 */
async function seedConversations(
  request: APIRequestContext,
  account: Account,
  convs: { contact: string; contactName: string; preview: string; message?: string }[],
) {
  const login = await request.post(`${API}/auth/login`, {
    data: { email: account.email, password: account.password },
  });
  expect(login.status()).toBe(201);
  const { user } = (await login.json()) as { user: { tenantId: string } };

  // El driver de Mongo vive en el backend; la URI solo apunta a la base en memoria.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { MongoClient, ObjectId } = require(resolve(__dirname, '../../backend/node_modules/mongodb')) as typeof import('mongodb');
  const uri = readFileSync(join(tmpdir(), 'maya-e2e-mongo-uri'), 'utf8').trim();
  expect(uri).toMatch(/^mongodb:\/\/(127\.0\.0\.1|localhost)/);
  const client = await MongoClient.connect(uri);
  try {
    const now = Date.now();
    const res = await client.db().collection('conversations').insertMany(
      convs.map((c, i) => ({
        tenantId: new ObjectId(user.tenantId),
        channel: 'instagram',
        accountId: new ObjectId(),
        contact: c.contact,
        contactName: c.contactName,
        lastMessagePreview: c.preview,
        lastMessageDirection: 'in',
        lastMessageAt: new Date(now - i * 60_000),
        unreadCount: 0,
        autoReply: true,
        status: 'open',
        escalated: false,
        escalationNotifiedTo: [],
        blocked: false,
        inTrash: false,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      })),
    );
    const messages = convs.flatMap((c, i) =>
      c.message
        ? [{
            tenantId: new ObjectId(user.tenantId),
            conversationId: res.insertedIds[i],
            direction: 'in',
            author: 'customer',
            type: 'text',
            text: c.message,
            status: 'read',
            at: new Date(now - i * 60_000),
            createdAt: new Date(now),
            updatedAt: new Date(now),
          }]
        : [],
    );
    if (messages.length) await client.db().collection('messages').insertMany(messages);
  } finally {
    await client.close();
  }
}

test.describe('Bandeja: papelera y bloqueos', () => {
  let account: Account;
  const stamp = Date.now();
  const SPAM = `Spam ${stamp}`;
  const CLIENTE = `Cliente ${stamp}`;
  const PROMO = `Promo ${stamp}`;

  test.beforeAll(async ({ request }) => {
    account = await registerByApi(request);
    await seedConversations(request, account, [
      { contact: `ig-spam-${stamp}`, contactName: SPAM, preview: 'Gana dinero ya' },
      { contact: `ig-cli-${stamp}`, contactName: CLIENTE, preview: 'Hola, quiero info' },
      { contact: `ig-promo-${stamp}`, contactName: PROMO, preview: 'Oferta' },
    ]);
  });

  test.beforeEach(async ({ page }) => {
    await loginByUi(page, account.email, account.password);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('eliminar varias a la papelera y restaurar', async ({ page }) => {
    const failures = watchForFailures(page);
    await page.goto('/inbox');
    const spamItem = page.locator('.chat-item', { hasText: SPAM });
    const promoItem = page.locator('.chat-item', { hasText: PROMO });
    const clienteItem = page.locator('.chat-item', { hasText: CLIENTE });
    await expect(spamItem).toBeVisible();

    await page.getByRole('button', { name: 'Más opciones de la bandeja' }).click();
    await page.getByRole('menuitem', { name: 'Seleccionar' }).click();
    await spamItem.click();
    await expect(page.getByText('1 seleccionada')).toBeVisible();
    await promoItem.click();
    await expect(page.getByText('2 seleccionadas')).toBeVisible();

    await page.getByRole('toolbar').getByRole('button', { name: 'Eliminar', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(page.locator('.toast-message', { hasText: '2 conversaciones movidas' })).toBeVisible();
    await expect(spamItem).toHaveCount(0);
    await expect(promoItem).toHaveCount(0);
    await expect(clienteItem).toBeVisible();

    await page.getByRole('button', { name: 'Más opciones de la bandeja' }).click();
    await page.getByRole('menuitem', { name: 'Papelera' }).click();
    const trash = page.getByRole('dialog', { name: 'Papelera' });
    await expect(trash.getByText(SPAM)).toBeVisible();
    await expect(trash.getByText(PROMO)).toBeVisible();
    await trash.getByRole('button', { name: 'Restaurar' }).first().click();
    await expect(page.locator('.toast-message', { hasText: 'Conversación restaurada' })).toBeVisible();
    await trash.getByRole('button', { name: 'Restaurar' }).first().click();
    await expect(page.locator('.toast-message', { hasText: 'Conversación restaurada' })).toBeVisible();
    await expect(trash.getByText('La papelera está vacía')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(spamItem).toBeVisible();
    await expect(promoItem).toBeVisible();

    // Siguen en la bandeja tras recargar: se restauraron en el servidor.
    await page.reload();
    await expect(spamItem).toBeVisible();
    await expect(promoItem).toBeVisible();
    expect(failures).toEqual([]);
  });

  test('bloquear un contacto y desbloquearlo desde la lista de bloqueados', async ({ page }) => {
    const failures = watchForFailures(page);
    await page.goto('/inbox');
    const item = page.locator('.chat-item', { hasText: CLIENTE });
    await item.click();

    await page.getByRole('button', { name: 'Detalles y acciones del chat' }).click();
    const details = page.getByRole('dialog', { name: 'Detalles del chat' });
    await details.getByRole('button', { name: 'Bloquear contacto' }).click();
    const dialog = page.getByRole('dialog', { name: 'Bloquear contacto' });
    await dialog.getByPlaceholder('Spam, acoso, número equivocado…').fill('Prueba e2e');
    await dialog.getByRole('button', { name: 'Bloquear', exact: true }).click();
    await expect(page.locator('.toast-message', { hasText: 'Contacto bloqueado' })).toBeVisible();
    await expect(item.getByText('Bloqueado')).toBeVisible();
    // La agenda sirve también con el chat bloqueado (HU138).
    await details.getByRole('button', { name: 'Agendar llamada' }).click();
    const agenda = page.getByRole('dialog', { name: 'Agendar llamada' });
    await expect(agenda).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(agenda).toHaveCount(0);
    await expect(details).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(details).toHaveCount(0);

    await page.getByRole('button', { name: 'Más opciones de la bandeja' }).click();
    await page.getByRole('menuitem', { name: 'Contactos bloqueados' }).click();
    const panel = page.getByRole('dialog', { name: 'Contactos bloqueados' });
    await expect(panel.getByText('Prueba e2e')).toBeVisible();
    await panel.getByRole('button', { name: `Desbloquear ig-cli-${stamp}` }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Desbloquear' }).click();
    await expect(page.locator('.toast-message', { hasText: 'Contacto desbloqueado' })).toBeVisible();
    await expect(panel.getByText('No hay contactos bloqueados')).toBeVisible();
    await page.keyboard.press('Escape');

    // El chat se desmarca por tiempo real (o al recargar si el socket tarda).
    await page.reload();
    await expect(page.locator('.chat-item', { hasText: CLIENTE }).getByText('Bloqueado')).toHaveCount(0);
    expect(failures).toEqual([]);
  });
});

test.describe('Bandeja: links en los mensajes (HU12)', () => {
  test('un link del cliente se ve como link y abre otra pestaña', async ({ page, request }) => {
    const account = await registerByApi(request);
    const stamp = Date.now();
    const NAME = `Links ${stamp}`;
    await seedConversations(request, account, [
      {
        contact: `ig-link-${stamp}`,
        contactName: NAME,
        preview: 'mira esto',
        message: 'Hola, mira https://example.com/oferta?x=1. <b>gracias</b>',
      },
    ]);
    const failures = watchForFailures(page);
    await loginByUi(page, account.email, account.password);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/inbox');
    await page.locator('.chat-item', { hasText: NAME }).click();

    const bubble = page.locator('.bubble-text', { hasText: 'mira' });
    const link = bubble.getByRole('link', { name: 'https://example.com/oferta?x=1' });
    await expect(link).toHaveAttribute('href', 'https://example.com/oferta?x=1');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(bubble).toHaveText('Hola, mira https://example.com/oferta?x=1. <b>gracias</b>');
    await expect(bubble.locator('b')).toHaveCount(0);
    expect(failures).toEqual([]);
  });
});

test.describe('Bandeja: tres paneles, teclado y móvil (HU138)', () => {
  let account: Account;
  const stamp = Date.now();
  const [ANA, BETO, CARO] = ['Ana', 'Beto', 'Caro'].map((n) => `${n} ${stamp}`);

  test.beforeAll(async ({ request }) => {
    account = await registerByApi(request);
    await seedConversations(request, account, [ANA, BETO, CARO].map((contactName, i) => ({
      contact: `ig-hu138-${i}-${stamp}`, contactName, preview: 'Hola', message: `Hola, soy ${contactName}`,
    })));
  });

  async function openInbox(page: Page, width: number, height: number) {
    await page.setViewportSize({ width, height });
    await loginByUi(page, account.email, account.password);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/inbox');
    await expect(page.locator('.chat-item')).toHaveCount(3);
  }
  const chat = (page: Page, name: string) => page.locator('.chat-item', { hasText: name });
  const toggle = (page: Page) => page.getByRole('button', { name: 'Detalles y acciones del chat' });
  /** Controles de la bandeja que quedan cortados por los bordes de la ventana. */
  const clipped = (page: Page, scope: string) => page.locator(scope).evaluate((root) =>
    [...root.querySelectorAll('button, input, textarea, label')]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 1 && (r.left < -1 || r.right > innerWidth + 1))
      .map(({ el }) => el.getAttribute('aria-label') || el.textContent?.trim()));

  test('en escritorio el panel es la tercera columna y recuerda si se ocultó', async ({ page }) => {
    const failures = watchForFailures(page);
    await openInbox(page, 1440, 900);
    await chat(page, ANA).click();
    const panel = page.getByRole('complementary', { name: 'Detalles del chat' });
    await expect(panel).toBeVisible();
    await expect(page.locator('.thread-name')).toHaveText(ANA);
    const name = await page.locator('.thread-name').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(name).toBeLessThanOrEqual(0);
    await expect(page.locator('.thread-sub')).toContainText('Responde el agente IA');
    expect(await clipped(page, '.inbox')).toEqual([]);

    await toggle(page).click();
    await expect(panel).toHaveCount(0);
    await page.reload();
    await chat(page, ANA).click();
    await expect(page.locator('.thread-name')).toHaveText(ANA);
    await expect(panel).toHaveCount(0);
    await toggle(page).click();
    await expect(panel).toBeVisible();
    expect(failures).toEqual([]);
  });

  test('con menos ancho el panel se abre encima y Escape lo cierra', async ({ page }) => {
    await openInbox(page, 1280, 800);
    await chat(page, ANA).click();
    const panel = page.getByRole('dialog', { name: 'Detalles del chat' });
    await expect(panel).toHaveCount(0);
    await toggle(page).click();
    await expect(panel).toBeVisible();
    // Un diálogo encima: Escape cierra solo ese y el foco vuelve al panel.
    const sale = page.getByRole('dialog', { name: 'Marcar como venta' });
    await panel.getByRole('button', { name: 'Marcar como venta' }).click();
    await expect(sale).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sale).toHaveCount(0);
    await expect(panel.getByRole('button', { name: 'Marcar como venta' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(toggle(page)).toBeFocused();
  });

  test('en el móvil nada se corta y los detalles retienen el foco', async ({ page }) => {
    await openInbox(page, 390, 844);
    expect(await clipped(page, '.chat-list')).toEqual([]);
    expect(await page.locator('.f-status').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await chat(page, ANA).click();
    expect(await clipped(page, '.thread')).toEqual([]);
    await toggle(page).click();
    const panel = page.getByRole('dialog', { name: 'Detalles del chat' });
    await expect(panel.getByRole('button', { name: 'Volver al chat' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await expect(panel.getByRole('button', { name: 'Volver al chat' })).not.toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toggle(page)).toBeFocused();
    // Al volver a la lista, el foco queda en el chat que se leía.
    await page.getByRole('button', { name: 'Volver a la lista' }).click();
    await expect(chat(page, ANA)).toBeFocused();
  });

  test('el borrador se conserva al cambiar de chat y se cambia con el teclado', async ({ page }) => {
    await openInbox(page, 1440, 900);
    await chat(page, ANA).click();
    const box = page.locator('.composer textarea');
    await box.fill('Te confirmo en un momento');
    await page.keyboard.press('Alt+ArrowDown');
    await expect(page.locator('.thread-name')).toHaveText(BETO);
    await expect(box).toHaveValue('');
    await expect(chat(page, ANA)).toContainText('Borrador: Te confirmo en un momento');
    await page.keyboard.press('Alt+ArrowUp');
    await expect(page.locator('.thread-name')).toHaveText(ANA);
    await expect(box).toHaveValue('Te confirmo en un momento');

    await chat(page, ANA).focus();
    await page.keyboard.press('ArrowDown');
    await expect(chat(page, BETO)).toBeFocused();
    await page.keyboard.press('End');
    await expect(chat(page, CARO)).toBeFocused();
  });
});
