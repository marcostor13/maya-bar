import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { API, registerByApi } from './support';

/**
 * Control automático de accesibilidad y diseño (HU146). Recorre las páginas del
 * menú, Configuración y los formularios principales a 1440 y 390 px:
 *   - axe con WCAG 2.2 A y AA;
 *   - ningún control cortado ni desplazamiento horizontal de la página.
 *
 * Los pendientes viven en `a11y-pendientes.json` y solo pueden bajar: falla si
 * aparece uno nuevo y también si uno ya está resuelto y sigue en la lista.
 */
const PENDING_FILE = join(__dirname, 'a11y-pendientes.json');
const SRC = resolve(__dirname, '../src/app');
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const VIEWS = [
  { name: 'escritorio', width: 1440, height: 900, isMobile: false },
  { name: 'móvil', width: 390, height: 844, isMobile: true },
];

/** Las rutas salen del código del menú: una página nueva queda cubierta sin tocar esta prueba. */
function routes(): string[] {
  const nav = readFileSync(join(SRC, 'layout/shell/nav-model.ts'), 'utf8');
  const company = nav.slice(nav.indexOf('const COMPANY'), nav.indexOf('const IMPULSADOR'));
  const menu = [...company.matchAll(/(?:route: |also: \[)([^}\]]+)/g)].flatMap((m) => [...m[1].matchAll(/'(\/[^']+)'/g)].map((r) => r[1]));
  const settings = readFileSync(join(SRC, 'pages/settings/settings-sections.ts'), 'utf8');
  const sections = [...settings.matchAll(/path: '([a-z][a-z-]*)'/g)].map((m) => `/settings/${m[1]}`);
  return [...new Set([...menu, ...sections])];
}

/** Pantallas que se abren desde una página: se revisan igual que las demás. */
/** `tabs`: pestañas o pasos de la pantalla; se revisa cada uno sin volver a entrar. */
const campaign = (channel: string) => async (p: Page) => {
  await p.getByRole('button', { name: 'Nueva campaña' }).first().click();
  await p.locator('.channel-tab').filter({ hasText: channel }).first().click();
};
const screens: { name: string; route: string; open: (p: Page) => Promise<void>; tabs?: string }[] = [
  { name: 'cliente nuevo', route: '/customers', open: (p) => p.getByRole('button', { name: /Nuevo (contacto|cliente)/ }).first().click() },
  { name: 'ficha de cliente', route: '/customers', open: (p) => p.getByText('Carla Mendoza').first().click() },
  { name: 'chat abierto', route: '/inbox', open: (p) => p.getByText('Carla Mendoza').first().click() },
  { name: 'oportunidad', route: '/leads', open: (p) => p.getByRole('button', { name: /Blanqueamiento/ }).first().click() },
  { name: 'agente IA', route: '/ai-agents', open: (p) => p.getByRole('button', { name: /Nuevo agente/ }).first().click(), tabs: '[role="tablist"] [role="tab"]' },
  {
    name: 'instrucciones del agente', route: '/ai-agents',
    open: async (p) => {
      await p.getByRole('button', { name: 'Editar' }).first().click();
      await p.getByRole('tab', { name: 'Instrucciones' }).click();
      await p.getByRole('button', { name: 'Abrir todas' }).click();
    },
  },
  { name: 'detalle', route: '/dashboard', open: () => Promise.resolve(), tabs: '[role="tablist"] [role="tab"]' },
  { name: 'tablero', route: '/leads', open: (p) => p.getByRole('button', { name: /ver tablero/i }).first().click() },
  { name: 'campaña de correo', route: '/campaigns', open: campaign('Email'), tabs: '.step' },
  { name: 'campaña de WhatsApp', route: '/campaigns', open: campaign('WhatsApp'), tabs: '.step' },
  { name: 'campaña de SMS', route: '/campaigns', open: campaign('SMS'), tabs: '.step' },
];

async function seed(request: Parameters<typeof registerByApi>[0]) {
  const account = await registerByApi(request, { paidPlan: true });
  const login = (await (await request.post(`${API}/auth/login`, { data: { email: account.email, password: account.password } })).json()) as {
    access_token: string; refresh_token?: string; user: { tenantId: string };
  };
  const post = async (path: string, data: object) => {
    const res = await request.post(`${API}${path}`, { headers: { Authorization: `Bearer ${login.access_token}` }, data });
    expect(res.status(), `${path}: ${await res.text()}`).toBeLessThan(300);
    return (await res.json()) as { _id: string };
  };
  const customer = await post('/customers', { name: 'Carla Mendoza', phone: '51987654321', email: 'carla@e2e.test', tags: ['VIP'] });
  await post('/customers', { name: 'Pedro Ruiz', phone: '51999000111' });
  await post('/leads', { title: 'Blanqueamiento', customerId: customer._id });
  await post('/campaigns', { name: 'Promo verano', type: 'email', subject: 'Hola', body: 'Texto', targeting: 'all' });
  await post('/ai-agents', {
    name: 'Vendedora', systemPrompt: '# Quién eres\n\nEres Ana.\n\n# Precios\n\n- Un mes: S/ 250 {{SEND_FILE:no-existe}}\n\n# Horarios\n\nLunes a viernes\n\n# Límites\n\nNo inventes.',
  });
  await post('/message-templates', { name: 'Recordatorio', channel: 'sms', body: 'Hola {nombre}' });

  // Los chats solo entran por webhook: se siembran en la Mongo en memoria del backend e2e.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { MongoClient, ObjectId } = require(resolve(__dirname, '../../backend/node_modules/mongodb')) as typeof import('mongodb');
  const uri = readFileSync(join(tmpdir(), 'maya-e2e-mongo-uri'), 'utf8').trim();
  expect(uri).toMatch(/^mongodb:\/\/(127\.0\.0\.1|localhost)/);
  const client = await MongoClient.connect(uri);
  try {
    const at = new Date();
    const tenantId = new ObjectId(login.user.tenantId);
    const conv = {
      tenantId, channel: 'whatsapp', accountId: new ObjectId(), lastMessageDirection: 'in', lastMessageAt: at, unreadCount: 2,
      autoReply: false, status: 'open', escalated: true, escalationReason: 'Pidió hablar con una persona', escalatedAt: at,
      escalationNotifiedTo: [], blocked: false, inTrash: false, createdAt: at, updatedAt: at,
    };
    const { insertedIds } = await client.db().collection('conversations').insertMany([
      { ...conv, contact: '51987654321', contactName: 'Carla Mendoza', customerId: new ObjectId(customer._id), lastMessagePreview: '¿Tienen cita mañana?' },
      { ...conv, contact: '51999000222', contactName: 'Jorge Salas', lastMessagePreview: 'Gracias', escalated: false, autoReply: true, unreadCount: 0 },
    ]);
    const msg = { tenantId, conversationId: insertedIds[0], type: 'text', at, createdAt: at, updatedAt: at };
    await client.db().collection('messages').insertMany([
      { ...msg, direction: 'out', author: 'agent', text: '¡Hola Carla! ¿Te ayudo a agendar?', status: 'read' },
      { ...msg, direction: 'in', author: 'customer', text: '¿Tienen cita mañana?', status: 'read' },
    ]);
  } finally {
    await client.close();
  }
  return login;
}

/** Espera a que respondan las peticiones de la pantalla (los sockets y sondeos no cuentan). */
function apiWatcher(page: Page) {
  const pending = new Set<unknown>();
  let last = Date.now();
  const done = (r: unknown) => { if (pending.delete(r)) last = Date.now(); };
  page.on('request', (r) => {
    if (r.url().startsWith(API) && !r.url().includes('socket.io')) { pending.add(r); last = Date.now(); }
  });
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  return async () => {
    const limit = Date.now() + 5_000;
    while (Date.now() < limit && (pending.size || Date.now() - last < 300)) await page.waitForTimeout(50);
  };
}

/** Cambia de página como lo hace un enlace del menú: sin volver a cargar la aplicación. */
async function visit(page: Page, url: string, reload: boolean) {
  const route = new URL(url).pathname;
  if (reload) {
    await page.goto(url);
  } else {
    await page.evaluate((path) => {
      document.querySelectorAll('main router-outlet + *').forEach((e) => (e as HTMLElement).setAttribute('data-anterior', ''));
      history.pushState({}, '', path);
      dispatchEvent(new PopStateEvent('popstate'));
    }, route);
    // De una sección de Configuración a otra solo cambia la de dentro: basta con que se vaya alguna.
    await page.waitForFunction(() => {
      const outlets = [...document.querySelectorAll('main router-outlet')];
      const inner = outlets.at(-1)?.nextElementSibling;
      return !!inner && !inner.hasAttribute('data-anterior');
    });
  }
  await expect(page.locator('main h1').first()).toBeAttached();
  // Si la ruta redirige, se estaría revisando otra pantalla.
  expect(new URL(page.url()).pathname).toBe(route);
}

/** Problemas de la pantalla tal como está: `axe:<regla>` o `diseño:<qué>`. */
async function problems(page: Page, quiet: () => Promise<void>): Promise<{ id: string; detail: string }[]> {
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
  await quiet();
  await page.evaluate(`window.axe || (() => { ${AXE} })()`);
  return page.evaluate(async () => {
    const out: { id: string; detail: string }[] = [];
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: { id: string; nodes: { target: string[]; failureSummary?: string }[] }[] }> } }).axe;
    const { violations } = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
    for (const v of violations) out.push({ id: `axe:${v.id}`, detail: v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ') + (/contrast|size/.test(v.id) ? ' · ' + (v.nodes[0].failureSummary ?? '').split('\n')[1]?.trim() : '') });

    // Dentro de algo que se desplaza en horizontal a propósito (una tabla, un tablero) no está cortado.
    const scrolls = (el: Element | null): boolean =>
      !!el && el !== document.body && (/(auto|scroll)/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth ? el.tagName !== 'MAIN' : scrolls(el.parentElement));
    const cut = [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [role="button"]')].filter((e) => {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      // Lo que está fuera por completo está escondido (menú lateral cerrado, enlace para saltar).
      if (r.left >= innerWidth || r.right <= 0) return false;
      return (r.right > innerWidth + 1 || r.left < -1) && !scrolls(e.parentElement);
    });
    if (cut.length) out.push({ id: 'diseño:control-cortado', detail: cut.slice(0, 4).map((e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 40)).join(' | ') });
    // Un control nativo oculto del todo dentro de su etiqueta solo se puede usar con el ratón (axe no lo ve).
    const mouseOnly = [...document.querySelectorAll<HTMLInputElement>('label input[type="file"], label input[type="checkbox"], label input[type="radio"]')]
      .filter((e) => !e.disabled && e.closest('label')!.checkVisibility() && !e.checkVisibility());
    if (mouseOnly.length) out.push({ id: 'diseño:solo-raton', detail: mouseOnly.map((e) => e.closest('label')!.textContent!.trim().slice(0, 40)).join(' | ') });
    const main = document.querySelector('main');
    const wide = Math.max(document.documentElement.scrollWidth - innerWidth, main ? main.scrollWidth - main.clientWidth : 0);
    if (wide > 1) out.push({ id: 'diseño:scroll-horizontal', detail: `${wide}px de más` });
    return out;
  });
}

async function open(browser: Browser, view: (typeof VIEWS)[number], login: object): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height }, isMobile: view.isMobile, hasTouch: view.isMobile, reducedMotion: 'reduce',
  });
  // Sin tope, un botón que no aparece dejaría la prueba esperando para siempre.
  context.setDefaultTimeout(8_000);
  await context.addInitScript((l) => {
    if (window !== window.top) return;
    const s = l as { access_token: string; refresh_token?: string; user: object };
    localStorage.setItem('token', s.access_token);
    if (s.refresh_token) localStorage.setItem('refresh_token', s.refresh_token);
    localStorage.setItem('user', JSON.stringify(s.user));
  }, login);
  return context;
}

test('HU146: las páginas del menú cumplen WCAG 2.2 AA y no se cortan', async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000);
  const login = await seed(request);
  const pages = routes();
  expect(pages.length).toBeGreaterThan(30);

  const found: Record<string, string[]> = {};
  const details: string[] = [];
  const contexts = await Promise.all(VIEWS.map((v) => open(browser, v, login)));
  const jobs = VIEWS.flatMap((v, i) => [
    ...pages.map((route) => ({ key: `${route} · ${v.name}`, route, view: i, act: undefined as ((p: Page) => Promise<void>) | undefined, tabs: undefined as string | undefined })),
    ...screens.map((s) => ({ key: `${s.route} › ${s.name} · ${v.name}`, route: s.route, view: i, act: s.open, tabs: s.tabs })),
  ]).filter((j) => !process.env.A11Y_ONLY || j.key.startsWith(process.env.A11Y_ONLY));
  expect(jobs.length, 'No hay pantallas que revisar').toBeGreaterThan(0);
  const broken: string[] = [];
  await Promise.all(
    // Dos pestañas por tamaño; cada una recorre páginas como lo haría una persona.
    [0, 0, 1, 1].map(async (view) => {
      const page = await contexts[view].newPage();
      const quiet = apiWatcher(page);
      let reload = true;
      for (let at = jobs.findIndex((j) => j.view === view); at >= 0; at = jobs.findIndex((j) => j.view === view)) {
        const [job] = jobs.splice(at, 1);
        try {
          await visit(page, baseURL + job.route, reload);
          // Tras abrir un formulario o fallar, la siguiente empieza de cero.
          reload = !!job.act;
          if (job.act) await job.act(page);
          const tabs = job.tabs ? page.locator(job.tabs) : null;
          await tabs?.first().waitFor();
          for (let t = 0; t < (tabs ? await tabs.count() : 1); t++) {
            await tabs?.nth(t).click();
            const key = tabs ? `${job.key} · ${t + 1}` : job.key;
            const list = await problems(page, quiet);
            if (list.length) found[key] = list.map((p) => p.id).sort();
            for (const p of list) details.push(`${key} → ${p.id}: ${p.detail}`);
          }
        } catch (e) {
          reload = true;
          broken.push(`${job.key}: ${(e as Error).message.split('\n')[0]}`);
        }
      }
    }),
  );
  await Promise.all(contexts.map((c) => c.close()));

  if (process.env.A11Y_ONLY) {
    // Para corregir una pantalla sin recorrer todas: A11Y_ONLY=/users npx playwright test a11y
    expect([...broken, ...details]).toEqual([]);
    return;
  }
  let pending: Record<string, string[]> = existsSync(PENDING_FILE) ? JSON.parse(readFileSync(PENDING_FILE, 'utf8')) : {};
  if (process.env.A11Y_UPDATE && !process.env.CI) {
    // Solo quita lo resuelto: lo nuevo nunca entra en la lista.
    pending = Object.fromEntries(Object.entries(pending).map(([k, ids]) => [k, ids.filter((id) => found[k]?.includes(id))] as const).filter(([, ids]) => ids.length));
    writeFileSync(PENDING_FILE, JSON.stringify(pending, null, 2) + '\n');
  }
  const flat = (r: Record<string, string[]>) => Object.entries(r).flatMap(([k, ids]) => ids.map((id) => `${k} → ${id}`));
  const known = new Set(flat(pending));
  const now = new Set(flat(found));

  expect.soft(broken, 'Pantallas que no se pudieron revisar').toEqual([]);
  expect.soft(details.filter((d) => ![...known].some((k) => d.startsWith(`${k}:`))), 'Problemas nuevos').toEqual([]);
  if (!broken.length) expect.soft([...known].filter((k) => !now.has(k)), 'Ya resueltos: quítalos de a11y-pendientes.json').toEqual([]);
});

test('lo importante se ve al entrar (HU141 C2, HU143 C3, HU144 C4) y el buscador abre un cliente (HU139 C4)', async ({ browser, request, baseURL }) => {
  const login = await seed(request);
  const [desktop, phone] = await Promise.all(VIEWS.map((v) => open(browser, v, login)));
  const top = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

  const customers = await phone.newPage();
  await customers.goto(`${baseURL}/customers`);
  const row = await customers.getByText('Carla Mendoza').first().boundingBox();
  expect(row!.y + row!.height).toBeLessThan(844);

  const leads = await desktop.newPage();
  await leads.goto(`${baseURL}/leads`);
  await expect(leads.getByText('Blanqueamiento').first()).toBeVisible();
  expect((await top(leads, '[aria-label="Embudo por etapas"]')).y).toBeLessThan(450);

  // HU139 C4: el buscador abre la ficha de un cliente con el teclado y devuelve el foco al cerrarse.
  const chip = leads.locator('main button').first();
  await chip.focus();
  const box = leads.getByRole('combobox', { name: 'Buscar una página o un cliente' });
  await leads.keyboard.press('Control+k');
  await expect(box).toBeFocused();
  await leads.keyboard.press('Escape');
  await expect(chip).toBeFocused();
  await leads.keyboard.press('Control+k');
  await expect(box).toBeFocused();
  await leads.keyboard.type('carla');
  await expect(leads.getByRole('listbox').getByRole('option', { name: /Carla Mendoza/ })).toHaveAttribute('aria-selected', 'true');
  await leads.keyboard.press('Enter');
  await expect(leads).toHaveURL(/\/customers\?(view|form)=/);
  await expect(leads.getByRole('region', { name: 'Carla Mendoza' })).toBeVisible();

  const home = await phone.newPage();
  await home.goto(`${baseURL}/dashboard`);
  await expect(home.locator('.attention')).toBeVisible();
  await home.waitForLoadState('networkidle');
  expect(await home.evaluate(() => Math.max(document.documentElement.scrollHeight, document.querySelector('main')!.scrollHeight))).toBeLessThan(844 * 3);
  await Promise.all([desktop.close(), phone.close()]);
});
