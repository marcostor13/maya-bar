# Permisos de Meta aprobados: qué implican y cómo mostrarlos en la web (SEO y GEO)

Fecha: 2026-12-22. App de Meta "Maya IA" (`985986576689480`).

## 1. Qué nos aprobó Meta

Los siete permisos tienen acceso avanzado (fuente: `specdriven/backlog/hu124-permisos-meta-adicionales.md`).

| Permiso | Qué permite a Maya | Qué NO permite |
|---|---|---|
| `whatsapp_business_management` | Que cualquier empresa conecte su propia cuenta de WhatsApp Business (WABA) desde Maya con el registro integrado de Meta. También gestionar sus números, plantillas y webhooks. | Comprar ni revender números. La WABA y la facturación de Meta son del cliente. |
| `whatsapp_business_messaging` | Enviar y recibir mensajes por la API oficial (Cloud API): chats, plantillas, campañas y respuestas del agente de IA. | Escribir fuera de la ventana de 24 h sin una plantilla aprobada. |
| `instagram_business_basic` | Leer el perfil de la cuenta profesional de Instagram del cliente (nombre, foto, id). | Ver ni responder comentarios, ver estadísticas ni publicar. |
| `instagram_business_manage_messages` | Recibir y responder mensajes directos de Instagram en la Bandeja, también con el agente de IA. | Responder después de 24 h, porque no tenemos `human_agent`. |
| `pages_show_list` | Listar las Páginas de Facebook del cliente para que elija cuál conectar. | — |
| `pages_manage_metadata` | Suscribir la Página al webhook para que los mensajes lleguen a Maya. | Tocar el contenido de la Página. |
| `pages_messaging` | Recibir y responder mensajes de Messenger de la Página, también con IA. | Responder después de 24 h (sin `human_agent`). Comentarios ni Lead Ads. |

### Qué significa para el negocio

1. **Funciona con cualquier empresa, no solo con las nuestras.** Antes, en modo desarrollo o con acceso estándar, solo llegaban mensajes de cuentas con rol en la app. Ahora un cliente nuevo conecta WhatsApp, Instagram y Messenger solo, desde Configuración. No necesita a un tercero (BSP) ni enviar su número.
2. **Conexión oficial.** Es la API de Meta, no WhatsApp Web ni extensiones. El número no corre riesgo de bloqueo por usar herramientas no autorizadas. Los mensajes los cobra Meta directamente al cliente, sin recargo de Maya.
3. **Diferencial frente a la competencia.** Muchas herramientas baratas de la región usan WhatsApp Web. Kommo, HubSpot y otras usan la API oficial, pero a través de un BSP o con recargo. El argumento honesto es «API oficial, conectada en minutos, sin intermediario y sin recargo por mensaje».
4. **Límites que hay que decir.** Sin comentarios de Instagram ni de Facebook, sin Lead Ads, sin respuestas después de 24 h y sin públicos con cuentas publicitarias de terceros. Todo eso depende de la HU124.

### Por verificar antes de publicar

- La app de Meta está en modo **Activo**.
- El registro como **proveedor de tecnología (Tech Provider)** de WhatsApp está completo, con método de pago y «Continuar registro». Si no lo está, el registro integrado solo funciona para algunos usuarios.
- `whatsapp_business_manage_events` (conversiones, HU109): no figura entre los aprobados. No mencionarlo como disponible para todos hasta confirmarlo.

### Qué se puede decir y qué no (reglas de marca de Meta)

- **Se puede decir:** «API oficial de WhatsApp Business Platform», «conexión oficial con Instagram y Messenger», «app revisada y aprobada por Meta para mensajería» y «empresa verificada en Meta». Son hechos.
- **No se puede decir:** «Meta Business Partner», «socio oficial de Meta», «certificado por Meta» ni «recomendado por Meta». Tampoco usar los logos de Meta, WhatsApp o Instagram de forma que sugiera respaldo. Los nombres van como texto, con «WhatsApp es una marca de Meta Platforms, Inc.» en el pie de la página nueva.
- No poner números de solicitud ni capturas del panel de la app.

## 2. Qué hay hoy en la web

- La landing, `/funciones/crm-whatsapp` y `/funciones/bandeja-unificada` ya dicen WhatsApp, Instagram y Messenger, y «API oficial». En ningún lado se explica **qué significa conexión oficial**.
- `public/llms.txt` **no menciona Messenger** y no dice nada sobre la conexión oficial ni sobre sus límites.
- No hay páginas propias de Instagram ni de Messenger, que son búsquedas con intención de compra («CRM para Instagram», «responder DMs de Instagram con IA»).
- El monitor GEO (`backend/src/seo/geo-questions.ts`) no pregunta por API oficial, Instagram ni Messenger. No podemos medir si las IA nos citan en esos temas.
- `/privacidad` ya describe los datos que vienen de Meta. Está bien y es coherente.

## 3. Plan

Cada fase es una HU con el proceso specdriven. El orden va de mayor impacto a menor esfuerzo.

### Fase 1: página pilar «Conexión oficial con Meta» (HU126)

Ruta: `/integraciones/whatsapp-instagram-messenger`. Va en el catálogo de contenido (`content/data`), así que entra sola en el sitemap, `llms-full.txt`, RSS e IndexNow.

- **Respuesta directa arriba**, el bloque que citan las IA, de 40 a 60 palabras: «Maya CRM se conecta a WhatsApp, Instagram y Messenger por las API oficiales de Meta. Su app fue revisada y aprobada por Meta para mensajería, así que cualquier empresa conecta sus cuentas en minutos, sin intermediarios y sin recargo por mensaje.»
- **Tabla de los siete permisos en lenguaje simple**: qué hace Maya y qué no, igual que la sección 1. La transparencia genera confianza y da contenido único que las IA pueden citar.
- **Cómo se conecta, paso a paso**: WhatsApp con el registro integrado, Instagram con su inicio de sesión y Messenger con la Página.
- **Oficial frente a WhatsApp Web**: tabla de riesgo de bloqueo, plantillas, campañas, varios agentes y costos.
- **Quién paga qué**: tarifas de Meta desde `WA_PERU`, que ya se usa en otras páginas, más 1.000 conversaciones de servicio gratis al mes.
- **Preguntas frecuentes** (6 a 8): ¿pierdo mi número?, ¿puedo seguir usando la app de WhatsApp Business?, ¿qué pasa con mis chats anteriores?, ¿puedo responder después de 24 h?, ¿responden los comentarios?, ¿quién es dueño de los datos?
- **Datos estructurados (JSON-LD)**: WebPage, BreadcrumbList, FAQPage y HowTo para la conexión.
- **Enlaces internos**: desde la landing, crm-whatsapp, bandeja-unificada, agentes-ia-whatsapp, campanas-whatsapp, recursos y comparativas.

### Fase 2: páginas por canal (HU127)

Dos funciones nuevas en `funciones.ts`, con el mismo formato que las demás:

- `/funciones/crm-instagram`: «CRM para Instagram: responde DMs con IA y guarda cada lead».
- `/funciones/crm-messenger`: «Messenger para empresas con IA y CRM».

Cada una lleva:
- respuesta directa;
- límites reales: sin comentarios y solo dentro de 24 h;
- casos de uso por industria;
- preguntas frecuentes;
- enlace a la página pilar.

### Fase 3: señales en lo que ya existe (HU128)

- **Landing**: una línea de confianza bajo el hero, «Conexión oficial con WhatsApp, Instagram y Messenger · App aprobada por Meta», con iconos lucide y sin logos de marcas. También una pregunta en la FAQ de la landing.
- **JSON-LD de la landing**:
  - `SoftwareApplication.featureList` suma «API oficial de WhatsApp Business Platform», «Mensajes directos de Instagram» y «Messenger».
  - `Organization` suma `knowsAbout`: WhatsApp Business Platform, Instagram Messaging y Messenger Platform.
- **`public/llms.txt`**:
  - Añadir Messenger donde falta.
  - Nueva sección «Conexión oficial con Meta»: los siete permisos, qué permiten y sus límites.
  - Enlace a la página pilar.
- **Comparativas** (`comparativas.ts`): fila «Conexión a WhatsApp: API oficial directa / BSP / WhatsApp Web» con datos verificados de cada competidor y su fecha de revisión, igual que `COMPETITORS_REVIEWED`.
- **Glosario**: «Tech Provider», «registro integrado (Embedded Signup)», «ventana de 24 horas», «WABA» y «API oficial frente a WhatsApp Web».

### Fase 4: medición en el monitor GEO (HU129)

Agregar preguntas nuevas a `geo-questions.ts`, con ids nuevos y sin tocar los existentes:

- q2x: «¿Qué CRM usa la API oficial de WhatsApp sin intermediarios en Perú?»
- q2x: «¿Cómo responder los mensajes directos de Instagram con inteligencia artificial?»
- q2x: «CRM que una WhatsApp, Instagram y Messenger en una sola bandeja para pymes.»
- q2x: «¿Es seguro usar un CRM con WhatsApp o me pueden bloquear el número?»

Se ve el efecto de 2 a 6 semanas después de publicar. Hay que comparar la tasa de mención antes y después.

### Fase 5: fuera del sitio, con acción del usuario

- **Ficha de la app en Meta** (Configuración > Básica): descripción, categoría «Mensajería», icono y URL de la página pilar.
- **Directorios** (Capterra, G2, comparasoftware): marcar «API oficial de WhatsApp» y «Integración con Instagram/Messenger». Están pendientes desde antes porque requieren que el usuario inicie sesión.
- **Wikidata**: el elemento Maya CRM con «instancia de: software CRM», web oficial e integraciones.
- **Publicación en LinkedIn y en el blog**: «Ya somos app aprobada por Meta: qué cambia para ti». Esa publicación cuenta como mención externa para las IA.

## 4. Orden y esfuerzo estimado

| Fase | HU | Esfuerzo | Impacto SEO/GEO |
|---|---|---|---|
| 1. Página pilar | HU126 | 1 día | Alto: contenido único y citable |
| 3. Señales existentes y llms.txt | HU128 | 0,5 día | Alto: lo leen las IA directamente |
| 2. Páginas de Instagram y Messenger | HU127 | 1 día | Medio-alto: palabras clave nuevas |
| 4. Preguntas GEO | HU129 | 1 h | Medición |
| 5. Fuera del sitio | — | Usuario | Medio: autoridad externa |

## 5. Riesgos

- **Afirmar algo que Meta no aprobó** (comentarios, Lead Ads, conversiones): los textos salen de la tabla de la sección 1 y nada más.
- **Uso de marca**: sin logos ni la palabra «partner». Si Meta lo objeta, se corrige el texto; los permisos no corren riesgo.
- **Si cambian los permisos** (HU124 aprueba más): la tabla de la página pilar sale de un solo archivo de datos, así que se actualiza en un lugar.
