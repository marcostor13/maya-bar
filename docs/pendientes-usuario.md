# Pendientes de tu lado (al 2026-12-17)

Lo que el código no puede hacer solo: consolas externas, términos legales,
credenciales y pruebas con cuentas, números y dinero reales.

## 1. Meta: app "Maya IA" (`985986576689480`)

**Estado de la revisión:** la segunda solicitud (5 permisos rechazados, con videos
nuevos y cuenta del revisor) se envió el 2026-11-24 y está **en revisión** (Meta
tarda hasta 20 días). Resultado de la primera solicitud:

- Aprobados con acceso avanzado: `whatsapp_business_management` y
  `whatsapp_business_messaging`.
- Rechazados: `instagram_business_basic`, `instagram_business_manage_messages`,
  `pages_show_list`, `pages_manage_metadata` y `pages_messaging`. Todos por el
  video: el caso de uso está permitido.

| # | Qué | Dónde |
|---|---|---|
| 1.1 | Registro como proveedor de tecnología — **hecho** (2026-11-24). | — |
| 1.2 | Método de pago de WhatsApp — **hecho**: VISA en la cuenta Maya IA `447412891798170`. La otra cuenta propia, Maya IA `1337226928401858`, sigue sin tarjeta. | business.facebook.com > Cuentas de WhatsApp |
| 1.3 | **Pasar la app a modo Activo** — Meta no lo permite hasta que aprueben la solicitud en curso ("primero debe enviarse y aprobarse la solicitud de revisión de la app"). Cuando llegue la aprobación, activar el interruptor "App Mode". Mientras tanto solo llegan mensajes de Messenger e Instagram de quien tenga un rol en la app. | Interruptor "App Mode" arriba del panel |
| 1.4 | Coolify: `FACEBOOK_LOGIN_CONFIG_ID` = `1075415515523668` — **comprobado**. | — |
| 1.5 | Videos de Messenger e Instagram subidos y solicitud enviada (2026-11-24). **Esperar el resultado** y responder si Meta pide algo. | Revisión de la app > Solicitudes |
| 1.6 | Cuenta de prueba del revisor — **hecha**. No la borres mientras dure la revisión. | mayacrm.site |
| 1.7 | **Lead Ads (HU60):** cuando quieras pedir `leads_retrieval` y `pages_read_engagement`, primero pon `META_LEAD_ADS_ENABLED=true` en el backend. Hasta entonces Maya no los pide al conectar Páginas, para que el video de la revisión muestre solo los 3 permisos solicitados. | Coolify > backend |

### Permisos aprobados (2026-12) — qué falta de tu lado (HU115–HU123)

| # | Qué | Dónde |
|---|---|---|
| 1.8 | Desplegar HU115–HU123 **antes del 29/12** y no cambiar `EMAIL_ENCRYPTION_KEY` ni `JWT_SECRET` (cifran los tokens de Meta: si cambian, todas las cuentas quedan en «Reconectar»). Respaldar antes las colecciones `instagramaccounts`, `messengeraccounts` y `whatsappaccounts`. | Coolify |
| 1.9 | Comprobar en Coolify `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `FACEBOOK_APP_ID` y `FACEBOOK_APP_SECRET`: en **/admin/channels → Salud de las cuentas** salen en verde o rojo (sin mostrar su valor). Sin secreto, los webhooks se rechazan. | /admin/channels |
| 1.10 | Pegar en la app de Meta las URL de **desautorizar** y **borrar datos** que muestra /admin/channels (Instagram → Configuración de la API, y Facebook Login → Configuración). | developers.facebook.com |
| 1.11 | En cada cuenta de Instagram y Página ya conectada, pulsar una vez **«Reactivar la recepción de mensajes»** para sumar los campos nuevos (`messaging_referral(s)`, reacciones, leído, postbacks). | Configuración → Instagram / Messenger |
| 1.12 | Pruebas reales: un DM a Instagram y a Messenger respondido por el agente; preguntas frecuentes y «Saludo y menú» visibles en la app; un clic en un anuncio de Messenger con «Enviar conversiones a Meta Ads» activo y una venta marcada; un link `m.me`/`ig.me` creado en Links. | Apps de Instagram y Messenger |
| 1.13 | **HU124**: decidir si se piden permisos extra (conversiones de Instagram a Meta Ads, `page_events`). | — |
| 1.14 | **HU125**: en la app de Meta → WhatsApp → Configuración → Campos de webhook, suscribir `account_update`, `account_review_update`, `phone_number_name_update` y `phone_number_quality_update`. | developers.facebook.com |
| 1.15 | **HU125**: probar el alta de WhatsApp con tu número: al final pulsar «Ir a la configuración de la función»; si se cierra con la X debe aparecer «Falta un paso». Revisar «Puesta en marcha» en la tarjeta y agregar el método de pago en WhatsApp Manager. | Configuración → WhatsApp |

## 2. Variables nuevas en Coolify (backend)

| Variable | Para qué | Valor |
|---|---|---|
| `OPENAI_API_KEY` | Agente de voz (HU73), con OpenAI Realtime. **Ya está puesta** (comprobado 2026-11-24). | — |
| `VOICE_REALTIME_MODEL` | Opcional; si falta se usa `gpt-realtime`. No hace falta ponerla. | — |
| `META_LEAD_ADS_ENABLED` | Ver 1.7 | `false` hasta que Meta apruebe |
| `SALES_NOTIFY_EMAIL` | Aviso de cada venta (HU75). Opcional: si falta va a `admin@ignia.site`. | — |
| `AI_ALERT_EMAIL` | Aviso si una IA deja de funcionar (HU150). Opcional: si falta va a `SALES_NOTIFY_EMAIL`. Ver `docs/aviso-ia-caida.md`. | — |
| `INVOICING_AUTO` | Emisión automática con Nubefact. Déjala sin poner (o `false`): facturas a mano desde Facturación > Comprobantes > Por facturar. | `false` |
| `SEO_MONITOR_ENABLED` | Monitoreo SEO/GEO (HU103). No hace falta: en producción ya corre. Ponla en `false` para apagarlo. | — |
| `NUBEFACT_URL`, `NUBEFACT_TOKEN` | Solo cuando quieras facturación automática. Ver `docs/facturacion-nubefact.md`. | pendiente |

## 3. Pruebas reales que solo tú puedes hacer

| Historia | Qué probar |
|---|---|
| HU150, aviso de IA caída | Los pasos de `docs/aviso-ia-caida.md`, en una empresa de prueba. |
| HU69, chat web | Pegar el código del widget (Configuración > Chat web) en un sitio real y conversar desde otro dispositivo. |
| HU70, puntaje de leads | Recibir mensajes reales y comprobar que el puntaje y el motivo tienen sentido (usa créditos de IA). |
| HU72, agencia | Activar el Plan Agencia en una empresa (Empresas > detalle). Para el dominio del panel: CNAME de la agencia hacia la app y el dominio añadido en Coolify (TLS). |
| HU73, agente de voz | Activarlo en los ajustes de llamadas de un número, llamar fuera de horario y comprobar que la cita aparece en el calendario y cuánto tarda en responder. No se probó contra OpenAI real. |
| Mercado Pago | Compra real de un plan mensual con tu tarjeta (`docs/activar-compras-mercadopago.md` §7): llega el correo "Nueva venta" a admin@ignia.site y el pago queda en "Por facturar". |
| Search Console y Bing | Hecho el 2026-11-27: Google (dominio verificado por TXT, sitemap con 21 URL, indexación pedida para 7 páginas) y Bing (verificado por CNAME en Cloudflare, sitemap enviado y las 21 URL enviadas a indexar). Revisar en una semana cuántas páginas indexó cada uno. |
| Blog, calculadora e IndexNow (HU91–HU94) | Desplegado (cd02a77) e IndexNow enviado el 2026-11-28 (32 URL, HTTP 202) e indexación solicitada en Search Console para `/blog`, la calculadora y `/guias/mejores-crm-whatsapp-peru` (2026-11-28). Compartir la calculadora en LinkedIn y en grupos de emprendedores: es el recurso más enlazable. Revisar en 4 semanas impresiones por guía. |
| Precios de la competencia | Cada trimestre, revisar las páginas oficiales de HubSpot, Kommo, Leadsales y Wati y actualizar `frontend/src/app/pages/content/data/comparativas.ts` (cifras y fecha de revisión). Próxima: febrero de 2027. |
| Caso de cliente para SEO | Conseguir un cliente con números reales y su permiso por escrito para publicar un caso (`docs/plan-seo-geo.md`, fase 3). |
| Perfiles de la marca | Hechos: LinkedIn (linkedin.com/company/mayacrm), YouTube (@mayacrm), Facebook e Instagram; los cuatro en el `sameAs` del JSON-LD. Google Business Profile "Maya CRM" creado (empresa de software, zona de servicio Perú, tel. 991 172 822): falta la verificación por video en business.google.com (grabar la oficina y una prueba de administración). G2: perfil "Maya CRM" aprobado el 2026-11-28 (solo G2, gratis; Capterra no, cobra por clic). G2 manda por correo el enlace público: cuando llegue, añadirlo al `sameAs` de `landing.ts`. Product Hunt: borrador de lanzamiento "Maya CRM" completo (textos en inglés, logo, 4 capturas, Payment Required, etiquetas CRM/Sales/Artificial Intelligence, primer comentario). Falta elegir la fecha y pulsar "Schedule launch": el lanzamiento es único y público, conviene programarlo un martes a jueves a las 00:01 PT y tener gente lista para comentar. |
| Firma del APK | Crear `frontend/android/key.properties` (ver `key.properties.example`) apuntando al keystore y con sus contraseñas; después `./gradlew assembleRelease` genera el APK firmado. |
| Webhook de Mercado Pago | En la app de Mercado Pago (Tus integraciones → Webhooks, modo productivo) marcar los eventos **Pagos**, **Planes y suscripciones** (`subscription_preapproval` y `subscription_authorized_payment`) con la URL `https://api.mayacrm.site/billing/webhooks/mercadopago`. Hasta hoy no ha llegado ningún aviso; mientras tanto la conciliación cada 10 min (HU78) activa las compras. |
| Yape | Pago real de un plan trimestral o una recarga eligiendo Yape en Mercado Pago (`docs/yape-mercadopago.md`). |
| HU6, llamadas | Sigue pendiente la llamada real con un número que tenga la Calling API activa. |
| Meta Ads: CAPI (HU84) | Ya no hay registro gratis (HU87): `CompleteRegistration` deja de dispararse. `META_TEST_EVENT_CODE` quitado del backend en Coolify el 2026-11-27: los eventos ya cuentan como reales. El evento a medir pasa a ser la compra. |
| Meta Ads: página, WhatsApp e Instagram | Hecho el 2026-11-26: la página Maya CRM pasó al portafolio "Marcos Torres Alarcón" (1035475214106769), donde está la cuenta de WhatsApp del 991 172 822, y se compartió con "Maya IA" con acceso total para los anuncios. El 991 172 822 es el número principal de la página e @mayacrmperu volvió a vincularse. Si "Maya CRM – PEN" no ofrece la página o el Instagram al crear anuncios, asignarlos en Maya IA > Cuentas publicitarias. |
| Meta Ads: Instagram | Falta poner el enlace de la biografía desde la app del celular (`docs/meta-ads-contenido.md`). |
| HU85, IA de la plataforma | Tras desplegar: en `/admin/ai` pegar la API key, elegir el modelo, "Probar", activar y guardar; luego probar un agente de una empresa sin key propia (`docs/ia-de-la-plataforma.md`). |
| HU86, cuenta demo | Tras desplegar (y otra vez tras el arreglo del orden de mensajes del 2026-11-28): Empresas > "Crear / restablecer demo" (carga los datos de HU89) y abrir https://mayacrm.site/demo en una ventana de incógnito: entra sin contraseña (HU90). Es de solo lectura (HU88); restablecerla solo si quieres fechas frescas, el prompt de ventas no cambia. Desde la demo no se puede enviar por WhatsApp (no tiene token). |
| HU87, sin prueba gratis | Hecho el 2026-11-27: la web abre el 51991172822 (agente de ventas); `WHATSAPP_NUMBER` del frontend en Coolify (producción) ya tiene ese número. Ya no hay registro gratis: las cuentas nacen al pagar en /checkout. |
| Meta Ads: campañas | Los borradores A y B se borraron el 2026-11-26 (había prueba gratis). Plan nuevo con videos en `docs/meta-ads-guiones.md`: grabar y pasarme los videos; los subo como borradores y tú publicas. |
| HU95, redirección 301 | Opcional. `http://mayacrm.site` → `https://` responde **302** (lo hace el proxy Traefik de Coolify; `www` → sin `www` ya es 301 desde el código). Google lo tolera, pero un 301 consolida mejor. En Coolify, app del frontend > Configuration > General: si tu versión trae la opción de redirección HTTPS permanente, actívala; no añadas a mano la etiqueta `redirect-to-https…permanent=true` porque ese middleware lo comparten otras apps del servidor y un conflicto de definiciones lo desactiva. Tras desplegar HU95: pedir indexación en Search Console de las guías y comparativas ampliadas. |
| HU97, agente de Factor Élite | (1–3 hechos el 2026-12-03.) 1) Confirmar con la academia el Yape, la cuenta BCP/CCI y el RUC que quedaron en el prompt de Katherin (salieron del prompt anterior). 2) En el agente > Derivación: activarla con el WhatsApp de la asesora, para que "lo consulto con la academia" le llegue a alguien. 3) Subir los afiches (ciclo y taller de multiplicar) como archivos del agente. 4) Si la academia extiende la preventa del 15-dic, editar la sección 4.1 del prompt. 5) Probar desde un celular: escribir "Hola" al número y tocar los botones. |
| Plan de captación con implementación (`docs/plan-clientes-implementacion.md`) | 1) Aprobar cupón `VERANO` (S/ 390). Desde la HU100 se crea en `/admin/coupons` → Nuevo cupón: código `VERANO`, Aplica a «La implementación», monto fijo S/ 100 en PEN, paquete Puesta en marcha (dura «una vez»). garantía de 7 días y Optimización mensual S/ 290. 2) Pedir permiso a Factor Élite para usar su caso. 3) Confirmar presupuesto: Meta S/ 1.500/mes desde la semana 1, Google S/ 1.500/mes desde el mes 2. 4) Decidir quién entrega si pasan de 8–10 implementaciones al mes. |
| HU98, implementación obligatoria | **Desplegada el 2026-12-04 (72ab529) sin la prueba del sandbox. Hacerla cuanto antes, o vigilar la primera venta mensual real:**<br>1) Prueba en el sandbox de Mercado Pago: compra mensual en `/checkout` con la Puesta en marcha. Comprobar:<br>• que hoy cobra solo la implementación;<br>• que llega el correo de bienvenida con "Activa el cobro mensual";<br>• que al autorizar la suscripción Mercado Pago **no cobra ese día** y muestra el primer cobro a un mes.<br>Si Mercado Pago cobra ese día, poner `CHECKOUT_SETUP_REQUIRED=false` en Coolify y avisarme.<br>2) Ya desplegadas juntas HU98, HU100 y HU101: la landing dice que la implementación es obligatoria y que en mensual hoy se paga solo eso. Si se usa `CHECKOUT_SETUP_REQUIRED=false`, la landing queda contradiciendo al checkout: avisarme para ajustar la nota "Hoy pagas". |
| HU101, textos de la implementación | Después de desplegar, pegar el bloque "Prompt" actualizado de `docs/agente-ventas-maya.md` en **Agentes IA > Maya — Ventas**. Hasta entonces, el agente en producción sigue ofreciendo la implementación como opcional. |

| HU103, Search Console en el panel SEO | Crear la cuenta de servicio: (1) en console.cloud.google.com, un proyecto con la API «Google Search Console API» activada; (2) IAM → Cuentas de servicio → crear una (sin roles) y en «Claves» agregar una clave JSON; (3) en Search Console → Configuración → Usuarios y permisos, agregar el correo de la cuenta con permiso «Restringido» en `sc-domain:mayacrm.site`; (4) pegar el JSON en **/admin/seo → Configuración**. Mientras tanto el panel muestra «Sin configurar» y lo demás funciona. |
| HU104, guías en borrador | Revisar cada lunes la guía nueva en **/admin/seo → Guías en borrador**: corregir los datos marcados con [VERIFICAR] (no deja publicar con ellos) y publicar o descartar. |

## 4. Fuera de lo hecho

- **HU71, app de iOS**: no se implementó (se dejó fuera a propósito).
- **HU72, fase 2**: cobro de la agencia a sus clientes y precio de sub-cuentas extra.
