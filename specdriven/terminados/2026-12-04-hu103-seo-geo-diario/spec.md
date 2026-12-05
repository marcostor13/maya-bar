# HU103 — Monitoreo diario de SEO y GEO · Especificación

Historia: `backlog/hu103-seo-geo-diario.md` · Fecha: 2026-12-04 · Estado: aprobada

## Objetivo

Que cada mañana, sin intervención, quede registrado:
- el estado técnico del sitio;
- si los asistentes de IA mencionan o citan a Maya CRM;
- el rendimiento en Google.

El superadmin lo ve en `/admin/seo` y recibe un correo cuando algo cambia.

## Alcance

- **Incluye:**
  - una corrida diaria a las 07:00, hora de Lima, y una corrida manual desde el panel;
  - chequeo técnico de cada URL del sitemap y de `robots.txt` y `llms.txt`;
  - IndexNow con las URL nuevas o cambiadas desde la corrida anterior;
  - panel GEO con un banco de 30 preguntas, de las que se hacen N por día en rotación (6 por defecto), a ChatGPT y a Claude, ambos con búsqueda web;
  - Search Console por API, si hay una cuenta de servicio cargada;
  - alertas por correo;
  - una página en el superadmin con la última corrida, la tendencia y la configuración.
- **Fuera de alcance:**
  - Gemini y Perplexity: no hay clave;
  - GA4;
  - Google Ads.

## Requisitos (EARS)

- **R1:** Cada día a las 07:00 (America/Lima), el sistema debe ejecutar una corrida, una sola por día, aunque haya más de una instancia del backend.
- **R2 (técnico):** Por cada URL del sitemap debe comprobar:
  - HTTP 200;
  - `<title>` y meta descripción presentes;
  - canonical igual a la URL;
  - que no haya `noindex`;
  - JSON-LD presente.

  Además, `robots.txt` no debe bloquear a GPTBot, ClaudeBot, PerplexityBot ni Google-Extended, y `llms.txt` debe responder 200.
- **R3 (IndexNow):** Cuando una URL es nueva o cambió su `lastmod`, el sistema debe enviarla a IndexNow una vez.
- **R4 (GEO):**
  - Por cada pregunta del día, en cada proveedor configurado, guarda si la respuesta **menciona** a Maya CRM, si **cita** mayacrm.site, qué competidores nombra y qué fuentes cita.
  - Si un proveedor no tiene clave, se omite sin fallar la corrida.
- **R5 (Search Console):**
  - Si hay credenciales, guarda clics, impresiones, CTR y posición de los últimos 28 días, más las 10 consultas y las 10 páginas principales.
  - Sin credenciales, esa parte queda "sin configurar".
- **R6 (alertas):** Debe enviar un correo al destino configurado cuando:
  - aparece un problema técnico nuevo;
  - Maya pasa a ser mencionada o citada por primera vez en una pregunta, o deja de serlo;
  - las impresiones de 28 días caen más de un 30 % frente a la corrida anterior;
  - una parte de la corrida falla.
- **R7 (panel):** Solo el SUPERADMIN ve `/admin/seo`, lanza una corrida manual (como máximo una cada 10 minutos) y edita la configuración:
  - destino del correo;
  - preguntas por día;
  - credenciales de Search Console, que se guardan cifradas y nunca se devuelven.

No funcionales:
- **R8:** Una corrida no debe tardar más de 15 minutos ni costar más de ~US$ 1 en IA. Cada parte tiene su propio tiempo límite.
- **R9:** Las claves de IA, Search Console e IndexNow no salen en logs ni en respuestas de la API.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dos llamadas a la corrida del mismo día → una sola corrida guardada | e2e |
| C2 | R2 | Una página con `noindex` y otra con 404 → 2 problemas técnicos | unitaria (analizador) + e2e con red simulada |
| C3 | R3 | Una URL con `lastmod` nuevo → IndexNow recibe solo esa | e2e |
| C4 | R4 | Respuestas simuladas: una menciona "Maya CRM" y cita mayacrm.site; otra no → se guarda bien y se detectan los competidores | unitaria + e2e |
| C5 | R5 | Sin credenciales → "sin configurar"; con credenciales simuladas → totales y consultas | e2e |
| C6 | R6 | Un problema técnico nuevo → un correo; la misma corrida repetida al día siguiente sin cambios → ningún correo | e2e |
| C7 | R7, R9 | Un usuario que no es SUPERADMIN → 403; `GET /admin/seo/config` no devuelve la clave | e2e |
| C8 | R7 | Panel: muestra la corrida, el GEO y el técnico; guarda la configuración con toast | unitaria del frontend |
| C9 | — | **[usuario]** Crear la cuenta de servicio de Search Console y pegar su JSON en el panel | manual |

## Supuestos

- Modelos:
  - Claude: `claude-opus-5-5` con effort `low` y `web_search_20260318` (`max_uses` 3);
  - ChatGPT: `SEO_GEO_OPENAI_MODEL`, por defecto `gpt-5-mini`, con la herramienta `web_search` de la Responses API.
- Costo estimado con 6 preguntas por día y 2 proveedores: entre US$ 0,5 y 1 al día. Se ajusta con "preguntas por día".
- El destino del correo por defecto es `SALES_NOTIFY_EMAIL`, o `admin@ignia.site` si no está configurado.
