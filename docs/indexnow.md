# IndexNow: avisar a Bing de las páginas nuevas (HU93)

IndexNow le dice a Bing (y a Yandex, Seznam y Naver) qué URL de mayacrm.site
son nuevas o cambiaron. Bing es la fuente de ChatGPT Search y Copilot, así que
una guía nueva puede aparecer en ellos en días y no en semanas.

## Cuándo

Después de cada deploy que añada o cambie páginas públicas (guías, comparativas,
calculadora, landing).

## Cómo

Desde `frontend/`:

```bash
node scripts/indexnow.mjs --dry-run   # muestra lo que se enviaría
node scripts/indexnow.mjs             # envía todas las URL del sitemap
node scripts/indexnow.mjs https://mayacrm.site/blog https://mayacrm.site/guias/responder-leads-rapido
```

Respuestas:

| Código | Qué significa |
|---|---|
| 200 / 202 | Recibidas. 202: IndexNow todavía va a validar la clave. |
| 403 | No encontró la clave: comprobar que `https://mayacrm.site/<clave>.txt` responde (el archivo está en `frontend/public/`). |
| 422 | Alguna URL no es de mayacrm.site. |
| 429 | Demasiados envíos; esperar. |

## Comprobar

Bing Webmaster Tools → mayacrm.site → **IndexNow**: muestra las URL recibidas
y cuándo las rastreó.

## Notas

- La clave es pública por diseño; no da acceso a nada.
- No se ejecuta desde GitHub Actions a propósito: tras el incidente en que algo
  reescribió el DNS de mayacrm.site desde un runner, se prefiere correrlo a mano.
- Google no usa IndexNow. Para Google: Search Console → Inspección de URL →
  "Solicitar indexación" en las páginas más importantes, y el sitemap ya enviado.
