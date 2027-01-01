/**
 * Genera todos los rasters de marca a partir de `public/logo.svg`,
 * `public/logo-light.svg` y `public/isotipo.svg` (las fuentes de verdad).
 *
 *   cd frontend
 *   npm i --no-save sharp png-to-ico
 *   node scripts/brand-assets.mjs
 *
 * Salidas: public/logo.png, public/logo-light.png (para fondos oscuros),
 * public/favicon.ico y public/icons/*.png.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, '../public');
const ICONS = path.join(PUBLIC, 'icons');
const MAYA = '#35C5CF';
const INK = '#06262D';
const ACCENT = '#FF6A45';

const logoSvg = fs.readFileSync(path.join(PUBLIC, 'logo.svg'));
const logoLightSvg = fs.readFileSync(path.join(PUBLIC, 'logo-light.svg'));
const isoSvg = fs.readFileSync(path.join(PUBLIC, 'isotipo.svg'), 'utf8');
const isoColor = Buffer.from(isoSvg);
/** Sobre azul maya: globo blanco con los puntos en tinta y achiote. */
const isoOnMaya = Buffer.from(isoSvg.replaceAll(MAYA, '#FFFFFF'));
/**
 * Silueta para los iconos de notificación: Android solo lee el alfa, así que
 * los puntos y la barra van calados con una máscara.
 */
const isoMono = Buffer.from(
  isoSvg
    .replace(/<path fill="#35C5CF"([^>]*)\/>/, '<path fill="#FFF" mask="url(#calado)"$1/>')
    .replace(/<g fill="#06262D">[\s\S]*<\/g>.*$/m, (dots) =>
      `<mask id="calado"><rect width="96" height="96" fill="#FFF"/>${dots.replaceAll(INK, '#000').replaceAll(ACCENT, '#000')}</mask>`),
);

/** Isotipo centrado sobre un fondo sólido, ocupando `ratio` del lienzo. */
async function iconOnBrand(size, ratio, out) {
  const mark = await sharp(isoOnMaya, { density: 900 })
    .resize(Math.round(size * ratio), Math.round(size * ratio))
    .png()
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: MAYA },
  })
    .composite([{ input: mark, gravity: 'centre' }])
    .png()
    .toFile(out);
}

/** Isotipo sobre fondo transparente (favicon, badge de notificación). */
async function iconTransparent(svg, size, ratio, out) {
  const inner = Math.round(size * ratio);
  const mark = await sharp(svg, { density: 900 }).resize(inner, inner).png().toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: mark, gravity: 'centre' }])
    .png()
    .toFile(out);
}

fs.mkdirSync(ICONS, { recursive: true });

// Lockup horizontal a 3x (se usa a 32-40 px de alto en la app y la landing).
await sharp(logoSvg, { density: 900 }).resize({ width: 930 }).png().toFile(path.join(PUBLIC, 'logo.png'));
// Variante para fondos oscuros (cabecera y pie de la web): la palabra en blanco.
await sharp(logoLightSvg, { density: 900 }).resize({ width: 930 }).png().toFile(path.join(PUBLIC, 'logo-light.png'));

// Iconos de la PWA: globo blanco sobre azul maya.
await iconOnBrand(192, 0.6, path.join(ICONS, 'icon-192.png'));
await iconOnBrand(512, 0.6, path.join(ICONS, 'icon-512.png'));
await iconOnBrand(180, 0.6, path.join(ICONS, 'apple-touch-icon.png'));
// Maskable: el icono debe caber en el círculo seguro del 80 %.
await iconOnBrand(192, 0.46, path.join(ICONS, 'icon-maskable-192.png'));
await iconOnBrand(512, 0.46, path.join(ICONS, 'icon-maskable-512.png'));
// Badge de notificación en Android: silueta blanca sobre transparente.
await iconTransparent(isoMono, 96, 0.78, path.join(ICONS, 'badge-96.png'));

// Favicon: color sobre transparente, legible en pestañas claras y oscuras.
const faviconSizes = [16, 32, 48];
const faviconFiles = [];
for (const size of faviconSizes) {
  const file = path.join(ICONS, `.favicon-${size}.png`);
  await iconTransparent(isoColor, size, 0.88, file);
  faviconFiles.push(file);
}
fs.writeFileSync(path.join(PUBLIC, 'favicon.ico'), await pngToIco(faviconFiles));
faviconFiles.forEach((f) => fs.unlinkSync(f));

console.log('Assets de marca regenerados.');

// ---------------------------------------------------------------------------
// App nativa (Capacitor / Android): iconos de launcher y splash.
// Se respetan los tamaños que ya existen en el proyecto, densidad por densidad.
// ---------------------------------------------------------------------------

const ANDROID_RES = path.join(here, '../android/app/src/main/res');

async function size(file) {
  return (await sharp(file).metadata()).width;
}

if (fs.existsSync(ANDROID_RES)) {
  const dirs = fs.readdirSync(ANDROID_RES);

  for (const dir of dirs.filter((d) => d.startsWith('mipmap-') && !d.includes('anydpi'))) {
    const base = path.join(ANDROID_RES, dir);
    const px = await size(path.join(base, 'ic_launcher.png'));

    await iconOnBrand(px, 0.6, path.join(base, 'ic_launcher.png'));
    // El adaptive icon recorta el 25 % exterior: el primer plano va más chico.
    await iconTransparent(isoOnMaya, px, 0.45, path.join(base, 'ic_launcher_foreground.png'));
    await sharp({ create: { width: px, height: px, channels: 4, background: MAYA } })
      .png()
      .toFile(path.join(base, 'ic_launcher_background.png'));

    // Redondo: el mismo icono recortado en círculo.
    const square = await sharp(path.join(base, 'ic_launcher.png')).toBuffer();
    const circle = Buffer.from(
      `<svg width="${px}" height="${px}"><circle cx="${px / 2}" cy="${px / 2}" r="${px / 2}" fill="#fff"/></svg>`,
    );
    await sharp(square)
      .composite([{ input: circle, blend: 'dest-in' }])
      .png()
      .toFile(path.join(base, 'ic_launcher_round.png'));
  }

  // Icono de la barra de estado. Android lo dibuja usando SOLO el alfa, así
  // que va en blanco puro sobre transparente: un PNG a color sale como un
  // cuadrado gris. Se respetan las densidades que ya existan.
  for (const dir of dirs.filter((d) => d.startsWith('drawable-') && !d.includes('night'))) {
    const icono = path.join(ANDROID_RES, dir, 'ic_stat_maya.png');
    if (!fs.existsSync(icono)) continue;
    await iconTransparent(isoMono, await size(icono), 0.88, icono);
  }

  // Splash: lockup centrado sobre blanco (el backgroundColor de capacitor.config).
  for (const dir of dirs) {
    const splash = path.join(ANDROID_RES, dir, 'splash.png');
    if (!fs.existsSync(splash)) continue;
    const meta = await sharp(splash).metadata();
    const width = Math.round(Math.min(meta.width, meta.height) * 0.62);
    const logo = await sharp(logoSvg, { density: 900 }).resize({ width }).png().toBuffer();
    await sharp({
      create: { width: meta.width, height: meta.height, channels: 4, background: '#FFFFFF' },
    })
      .composite([{ input: logo, gravity: 'centre' }])
      .png()
      .toFile(splash + '.tmp');
    fs.renameSync(splash + '.tmp', splash);
  }

  console.log('Iconos y splash de Android regenerados.');
}
