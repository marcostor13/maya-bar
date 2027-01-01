/**
 * HU152: las páginas prerenderizadas llegan completas en el HTML y sus enlaces funcionan sin
 * JavaScript, así que Angular arranca después del primer pintado: cuando la página terminó de
 * cargar y el navegador está libre, o antes si la persona toca algo. `withIncrementalHydration()`
 * (`app.config.ts`) repite ese primer toque cuando Angular ya está listo.
 * `index.csr.html` (el panel) no se toca: ahí el JavaScript es lo primero que hace falta.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/frontend/browser/', import.meta.url));
const MAIN = /<script src="(main-[^"]+\.js)" type="module"><\/script>/;
const PRELOAD = /<link rel="modulepreload" href="([^"]+)">/g;

const loader = (main, chunks) =>
  `<script>(function(){var d=document,s=0,e=['pointerdown','keydown','touchstart'];` +
  `function go(){if(s)return;s=1;e.forEach(function(n){removeEventListener(n,go,true)});` +
  `${JSON.stringify(chunks)}.forEach(function(h){var l=d.createElement('link');l.rel='modulepreload';l.href=h;d.head.appendChild(l)});` +
  `var m=d.createElement('script');m.type='module';m.src=${JSON.stringify(main)};d.body.appendChild(m)}` +
  `e.forEach(function(n){addEventListener(n,go,{capture:true,passive:true})});` +
  `function idle(){window.requestIdleCallback?requestIdleCallback(go,{timeout:1500}):setTimeout(go,200)}` +
  // El navegador avisa cuando ya pintó contenido; en una pestaña oculta no pinta y manda el temporizador.
  `addEventListener('load',function(){setTimeout(go,4000);try{new PerformanceObserver(function(l,o){` +
  `if(l.getEntriesByName('first-contentful-paint').length){o.disconnect();setTimeout(idle,50)}})` +
  `.observe({type:'paint',buffered:true})}catch(x){idle()}})})()</script>`;

const files = readdirSync(root, { recursive: true }).filter((f) => /(^|[\\/])index\.html$/.test(f));
let changed = 0;
for (const f of files) {
  const path = join(root, f);
  const html = readFileSync(path, 'utf8');
  const main = html.match(MAIN)?.[1];
  if (!main) throw new Error(`prerender-defer: no encuentro el script principal en ${f}; revisa si Angular cambió el HTML que genera.`);
  const chunks = [...html.matchAll(PRELOAD)].map((m) => m[1]);
  writeFileSync(path, html.replace(PRELOAD, '').replace(MAIN, () => loader(main, chunks)));
  changed++;
}
if (!changed) throw new Error('prerender-defer: no hay páginas prerenderizadas en dist/frontend/browser.');
console.log(`JavaScript diferido en ${changed} páginas prerenderizadas.`);
