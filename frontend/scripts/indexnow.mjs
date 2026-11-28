/**
 * Avisa a IndexNow (Bing, Yandex y otros; Bing alimenta a ChatGPT Search y
 * Copilot) de las URL nuevas o cambiadas de mayacrm.site (HU93). Se ejecuta a
 * mano después de cada deploy con contenido nuevo:
 *
 *   node scripts/indexnow.mjs                 → todas las URL del sitemap
 *   node scripts/indexnow.mjs URL1 URL2 ...   → solo esas
 *   node scripts/indexnow.mjs --dry-run       → muestra lo que enviaría
 *
 * La clave es pública por diseño: IndexNow la lee en https://mayacrm.site/<clave>.txt
 * para comprobar que el sitio es nuestro (archivo en `public/`).
 */
const SITE = 'https://mayacrm.site';
const HOST = 'mayacrm.site';
export const INDEXNOW_KEY = '89d3bef2f317ec2509ea6d827a9a2e58';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
let urls = args.filter((a) => !a.startsWith('--'));

if (!urls.length) {
  const res = await fetch(`${SITE}/sitemap.xml`);
  if (!res.ok) {
    console.error(`[indexnow] no se pudo leer el sitemap: HTTP ${res.status}`);
    process.exit(1);
  }
  urls = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

const foreign = urls.filter((u) => {
  try {
    return new URL(u).host !== HOST;
  } catch {
    return true;
  }
});
if (foreign.length) {
  console.error(`[indexnow] URL fuera de ${HOST}, no se envía nada:\n${foreign.join('\n')}`);
  process.exit(2);
}
if (!urls.length) {
  console.error('[indexnow] no hay URL que enviar');
  process.exit(1);
}

const body = { host: HOST, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: urls };
if (dryRun) {
  console.log(JSON.stringify(body, null, 2));
  console.log(`[indexnow] dry-run: ${urls.length} URL, nada enviado`);
  process.exit(0);
}

const res = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body),
});
const meaning = { 200: 'recibidas', 202: 'recibidas; la clave se validará', 400: 'formato no válido', 403: 'clave no encontrada en el sitio', 422: 'URL no válidas para este host', 429: 'demasiadas solicitudes' };
console.log(`[indexnow] HTTP ${res.status}: ${meaning[res.status] ?? 'respuesta inesperada'} (${urls.length} URL)`);
process.exit(res.ok ? 0 : 1);
