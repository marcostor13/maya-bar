# HU106 — Prospección por canal, con OpenStreetMap y zona en el mapa · Especificación

Historia: `backlog/hu106-prospeccion-canales-osm.md` · Fecha: 2026-12-09 · Estado: aprobada

## Objetivo

Que cada búsqueda de prospección devuelva empresas con sus canales de contacto
detectados y permita pedir un canal concreto, usando OpenStreetMap cuando no hay
(o no se quiere) Google Places, sobre una zona elegida con radio y siguiendo las
indicaciones que escriba el usuario.

## Usuarios

- Dueño / vendedor (roles CRM con módulo `leads`): arma listas por canal.

## Alcance

- Incluye: fuente OpenStreetMap (Overpass) y geocodificación (Nominatim);
  campos `channels`, `instructions`, `source` y `geo` en la búsqueda; detección
  de correo, WhatsApp, Instagram y teléfono por prospecto (datos de la fuente +
  lectura de su web); filtro por canal; selector de zona con radio y vista previa
  del mapa; indicaciones para el agente.
- **Fuera de alcance:** enviar mensajes a los prospectos; scraping de Instagram;
  mapa interactivo para dibujar polígonos; validar que un número tenga WhatsApp.

## Requisitos (EARS)

- **R1** — Cuando se crea una búsqueda con `source: 'osm'`, o sin key de Google
  Places ni de Serper, el sistema debe buscar empresas en OpenStreetMap con las
  etiquetas que proponga la IA, dentro de la zona.
- **R2** — Cuando la búsqueda trae `geo` (lat, lng, radio), el sistema debe
  limitar OpenStreetMap a ese círculo y sesgar Google Places hacia él; sin `geo`
  y con fuente OSM debe geocodificar el texto de la zona.
- **R3** — Cuando termina la búsqueda, cada prospecto debe guardar los canales
  detectados (`email`, `whatsapp`, `instagram`, `phone`) y sus datos.
- **R4** — Cuando la búsqueda pide canales concretos, el sistema solo debe
  guardar empresas que tengan al menos uno de ellos; sin canales pedidos guarda
  todas con lo que encuentre.
- **R5** — Cuando la búsqueda trae `instructions`, la IA debe recibirlas al
  planear las consultas y al puntuar.
- **R6** — Cuando el usuario escribe una zona y pulsa ubicar, el sistema debe
  ofrecer lugares de Nominatim y dejar elegir uno y un radio.
- **R7** — Si OSM o la geocodificación fallan o la zona no se encuentra, entonces
  la búsqueda debe fallar con un mensaje accionable.
- **R8** (seguridad) — Las etiquetas OSM de la IA se validan con una lista
  blanca de formato antes de armar la consulta; `tenantId` siempre del JWT; la
  geocodificación exige sesión y permiso `leads`.
- **R9** (cortesía) — Las llamadas a Nominatim y Overpass llevan User-Agent
  propio y tiempo máximo.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R8 | Dadas etiquetas de la IA válidas e inválidas, cuando se arma la consulta Overpass, entonces solo entran las válidas | unitaria `prospecting-osm.spec.ts` |
| C2 | R1, R3 | Dado un elemento OSM con `contact:email`, `contact:instagram`, `phone`, cuando se convierte, entonces el candidato trae esos datos | unitaria `prospecting-osm.spec.ts` |
| C3 | R3 | Dado un prospecto con correo, móvil peruano e Instagram, cuando se detectan canales, entonces salen `email`, `whatsapp`, `instagram`, `phone` | unitaria `prospecting-channels.spec.ts` |
| C4 | R4 | Dada una búsqueda con `channels: ['email']`, cuando termina, entonces solo se guardan empresas con correo | unitaria `prospecting-research.service.spec.ts` |
| C5 | R1, R2 | Dada una búsqueda sin keys de Places/Serper y con `geo`, cuando corre, entonces consulta Overpass y guarda prospectos con `source: 'osm'` | unitaria `prospecting-research.service.spec.ts` |
| C6 | R5 | Dada una búsqueda con indicaciones, cuando se pide el plan a la IA, entonces el prompt las incluye | unitaria `prospecting-research.service.spec.ts` |
| C7 | R6 | Dado un texto de zona, cuando se llama `GET /prospecting/geocode`, entonces devuelve lugares con lat/lng | unitaria del controlador + manual en producción |
| C8 | R4 | Dada la lista de prospectos, cuando se filtra por canal, entonces solo salen los que lo tienen | unitaria `prospecting.service.spec.ts` |
| C9 | R6 | En la pantalla, el formulario permite elegir canales, fuente, zona con radio e indicaciones | prueba de componente + manual |

## Supuestos y decisiones por defecto

- WhatsApp se infiere de un enlace `wa.me` en la web, de la etiqueta OSM o de un
  móvil peruano (+51 9XXXXXXXX). No se comprueba que el número tenga WhatsApp.
- "Contacto directo" = teléfono (llamada o visita); canal `phone`.
- El mapa es una vista previa de OpenStreetMap (iframe), no un mapa editable.
- Radio por defecto 5 km; máximo 50 km (límite de Google Places).

## Preguntas abiertas

- Ninguna.
