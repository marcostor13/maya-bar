import { ContentPage } from '../content.model';
import { WA_PERU, fmtUsd as usd } from '../facts';

const UPDATED = '2026-12-22';
const META_PRICING = { label: 'Meta: precios de WhatsApp Business Platform', url: WA_PERU.source };
const META_APP_REVIEW = { label: 'Meta: revisión de apps y niveles de acceso', url: 'https://developers.facebook.com/docs/app-review' };
const META_IG_MESSAGING = { label: 'Meta: API de mensajes de Instagram', url: 'https://developers.facebook.com/docs/instagram-platform' };
const META_MESSENGER = { label: 'Meta: Messenger Platform', url: 'https://developers.facebook.com/docs/messenger-platform' };

/** Ruta de la página pilar (HU126). */
export const META_PILLAR = 'integraciones/whatsapp-instagram-messenger';

/**
 * Permisos de la app de Meta de Maya CRM aprobados con acceso avanzado
 * (`docs/plan-permisos-meta-web.md`). Única fuente: si Meta aprueba otro
 * permiso (HU124), se agrega aquí y la página cambia sola.
 */
export const META_PERMISSIONS: { name: string; does: string; doesNot: string }[] = [
  {
    name: 'whatsapp_business_management',
    does: 'Conectar tu propia cuenta de WhatsApp Business desde Maya con el registro de Meta y administrar tus números, plantillas y avisos.',
    doesNot: 'No compra ni revende números: la cuenta y la facturación de Meta son tuyas.',
  },
  {
    name: 'whatsapp_business_messaging',
    does: 'Enviar y recibir mensajes por la API oficial: chats del equipo, plantillas, campañas y respuestas del agente de IA.',
    doesNot: 'No escribe fuera de la ventana de 24 horas sin una plantilla aprobada.',
  },
  {
    name: 'instagram_business_basic',
    does: 'Leer el nombre, la foto y el identificador de tu cuenta profesional de Instagram para mostrarla en la bandeja.',
    doesNot: 'No publica, no ve estadísticas y no lee ni responde comentarios.',
  },
  {
    name: 'instagram_business_manage_messages',
    does: 'Recibir y responder los mensajes directos de Instagram en la bandeja, también con el agente de IA.',
    doesNot: 'No responde después de 24 horas desde el último mensaje del cliente.',
  },
  {
    name: 'pages_show_list',
    does: 'Mostrar tus Páginas de Facebook para que elijas cuál conectar.',
    doesNot: 'No ve Páginas que no administras.',
  },
  {
    name: 'pages_manage_metadata',
    does: 'Suscribir la Página para que los mensajes de Messenger lleguen a Maya al instante.',
    doesNot: 'No cambia el contenido ni la configuración pública de tu Página.',
  },
  {
    name: 'pages_messaging',
    does: 'Recibir y responder los mensajes de Messenger de tu Página, también con el agente de IA.',
    doesNot: 'No responde después de 24 horas ni gestiona comentarios o formularios de anuncios.',
  },
];

const BRAND_NOTE = 'WhatsApp, Instagram y Messenger son marcas de Meta Platforms, Inc.';

/** HU126: página pilar de la conexión oficial con Meta y páginas por canal. */
export const INTEGRATION_PAGES: ContentPage[] = [
  {
    slug: META_PILLAR,
    kind: 'funcion',
    title: 'Conexión oficial con WhatsApp, Instagram y Messenger | Maya CRM',
    description: 'Maya CRM se conecta por las API oficiales de Meta. Qué permite cada permiso aprobado, qué no, cómo conectar tus cuentas y quién cobra los mensajes.',
    h1: 'Conexión oficial con WhatsApp, Instagram y Messenger',
    answer: 'Maya CRM se conecta a WhatsApp, Instagram y Messenger por las API oficiales de Meta. Su app fue revisada y aprobada por Meta para mensajería, así que cualquier empresa conecta sus propias cuentas en minutos, sin intermediarios y sin recargo por mensaje.',
    updated: UPDATED,
    published: UPDATED,
    sections: [
      {
        h2: '¿Qué significa que la conexión sea oficial?',
        paragraphs: [
          'Meta revisa cada app que pide acceso a los datos de empresas que no son la suya. Maya CRM pasó esa revisión para siete permisos de mensajería: con ellos, la conexión funciona para cualquier empresa que la autorice, no solo para cuentas de prueba.',
          'La conexión usa la API de WhatsApp Business (Cloud API), la API de mensajes de Instagram y Messenger Platform. No usa WhatsApp Web, extensiones del navegador ni aplicaciones que imitan un teléfono.',
        ],
      },
      {
        h2: '¿Qué permisos aprobó Meta y qué permite cada uno?',
        paragraphs: ['Esta es la lista completa. Si un permiso no aparece aquí, Maya CRM no lo usa.'],
        table: {
          head: ['Permiso', 'Qué hace Maya CRM', 'Qué no hace'],
          rows: META_PERMISSIONS.map((p) => [p.name, p.does, p.doesNot]),
          note: `Permisos con acceso avanzado en la app de Meta de Maya CRM, revisados el ${UPDATED}. ${BRAND_NOTE}`,
        },
      },
      {
        h2: '¿Cómo se conecta cada canal?',
        steps: [
          'WhatsApp: en Configuración → WhatsApp pulsas «Conectar» y se abre el registro de Meta. Eliges o creas tu cuenta de WhatsApp Business, verificas el número y vuelves a Maya con el número listo.',
          'Instagram: en Configuración → Instagram inicias sesión con tu cuenta profesional y autorizas los mensajes. Los DM empiezan a llegar a la bandeja.',
          'Messenger: en Configuración → Messenger inicias sesión con Facebook, eliges la Página y Maya la suscribe a los mensajes.',
          'Al terminar, cada conversación llega a la bandeja unificada con la ficha del contacto, y el agente de IA puede responder si lo activas.',
        ],
      },
      {
        h2: '¿En qué se diferencia de usar WhatsApp Web o una extensión?',
        table: {
          head: ['', 'API oficial (Maya CRM)', 'WhatsApp Web o extensiones'],
          rows: [
            ['Riesgo de bloqueo del número', 'El que tiene cualquier empresa que cumple las reglas de Meta', 'Alto: Meta prohíbe automatizar la app'],
            ['Varios vendedores en un número', 'Sí, desde una bandeja compartida', 'Depende de un teléfono encendido'],
            ['Escribir primero o campañas', 'Con plantillas aprobadas por Meta', 'Mensajes uno por uno, sin plantillas'],
            ['Agente de IA', 'Responde por la API, también de noche', 'No es posible sin herramientas no autorizadas'],
            ['Quién cobra los mensajes', 'Meta, directo a tu cuenta', 'Nadie, pero sin garantías'],
          ],
        },
      },
      {
        h2: '¿Quién cobra los mensajes?',
        paragraphs: [
          `Meta cobra los mensajes de WhatsApp directamente a tu cuenta, según el país del cliente y la categoría de la plantilla. En Perú, la tarifa de lista vigente desde el ${WA_PERU.effective} es ${usd(WA_PERU.marketing)} por mensaje de marketing, ${usd(WA_PERU.utility)} de utilidad y ${usd(WA_PERU.authentication)} de autenticación.`,
          'Responder dentro de las 24 horas es gratis hasta 1.000 mensajes de servicio al mes por número. Maya CRM no suma recargo a ningún mensaje. Instagram y Messenger no cobran por mensaje.',
        ],
      },
      {
        h2: '¿Qué no hace la conexión todavía?',
        items: [
          'No lee ni responde comentarios de Instagram o de Facebook: solo mensajes directos.',
          'No recibe formularios de anuncios de Meta (Lead Ads).',
          'No responde por Instagram ni por Messenger después de 24 horas desde el último mensaje del cliente.',
          'No crea públicos ni lee resultados en cuentas publicitarias de terceros.',
        ],
      },
    ],
    faqs: [
      { q: '¿Pierdo mi número de WhatsApp al conectarlo?', a: 'No. El número sigue siendo tuyo y queda en tu cuenta de WhatsApp Business de Meta. Si un día dejas Maya CRM, lo conectas a otro sistema.' },
      { q: '¿Puedo seguir usando la app de WhatsApp Business en el celular?', a: 'Sí, si conectas el número con la coexistencia de Meta: el mismo número funciona en la app del celular y en la API a la vez.' },
      { q: '¿Me pueden bloquear el número por usar Maya CRM?', a: 'La API oficial es la vía que Meta autoriza para empresas. El número solo corre riesgo si se incumplen las reglas de Meta, por ejemplo con mensajes que los clientes reportan como spam.' },
      { q: '¿Puedo responder un DM de Instagram después de 24 horas?', a: 'No. Instagram y Messenger solo permiten responder dentro de las 24 horas desde el último mensaje del cliente, y Maya CRM respeta ese límite.' },
      { q: '¿Maya CRM responde los comentarios de Instagram?', a: 'Todavía no. La conexión aprobada cubre los mensajes directos; los comentarios necesitan otro permiso de Meta.' },
      { q: '¿Quién es dueño de los datos de las conversaciones?', a: 'Tu empresa. Maya CRM los usa solo para prestarte el servicio, no para su propia publicidad, y puedes exportarlos o pedir que se borren.' },
      { q: '¿Necesito un intermediario o proveedor de WhatsApp aparte?', a: 'No. Conectas tu cuenta de WhatsApp Business directamente desde Maya CRM con el registro de Meta, sin otro proveedor en medio.' },
    ],
    related: ['crm-whatsapp', 'bandeja-unificada', 'agentes-ia-whatsapp', 'campanas-whatsapp', 'crm-instagram', 'crm-messenger'],
    sources: [META_APP_REVIEW, META_PRICING, META_IG_MESSAGING, META_MESSENGER],
  },
  {
    slug: 'crm-instagram',
    kind: 'funcion',
    title: 'CRM para Instagram: responde DMs con IA | Maya CRM',
    description: 'Atiende los mensajes directos de Instagram desde una bandeja compartida, con agente de IA y la ficha de cada lead. Conexión oficial de Meta.',
    h1: 'CRM para Instagram: responde los DM con IA y guarda cada lead',
    answer: 'Un CRM para Instagram junta los mensajes directos de tu cuenta profesional en una bandeja compartida y guarda a cada persona como contacto. Maya CRM se conecta por la API oficial de Meta y su agente de IA responde los DM dentro de las 24 horas.',
    updated: UPDATED,
    published: UPDATED,
    sections: [
      {
        h2: 'Qué hace Maya CRM con Instagram',
        items: [
          'Los mensajes directos llegan a la bandeja unificada junto con WhatsApp, Messenger y correo.',
          'Cada persona queda como contacto con origen Instagram, etiquetas y su historial.',
          'El agente de IA responde con la información de tu negocio y pasa la conversación a una persona cuando hace falta.',
          'Botones, respuestas rápidas y preguntas frecuentes para guiar al cliente.',
          'Si el chat viene de un anuncio, queda registrado de qué anuncio llegó.',
        ],
      },
      {
        h2: 'Límites que conviene conocer',
        items: [
          'Solo mensajes directos: Maya CRM no lee ni responde comentarios de publicaciones.',
          'Instagram permite responder dentro de las 24 horas desde el último mensaje del cliente; después, la conversación espera a que el cliente vuelva a escribir.',
          'Hace falta una cuenta profesional (empresa o creador) de Instagram.',
        ],
      },
      {
        h2: 'Cómo se conecta',
        steps: [
          'En Configuración → Instagram pulsas «Conectar» e inicias sesión con tu cuenta profesional.',
          'Autorizas los mensajes en la ventana de Meta.',
          'Activas el agente de IA si quieres que responda solo.',
        ],
      },
    ],
    faqs: [
      { q: '¿El agente de IA responde los DM de Instagram?', a: 'Sí, dentro de las 24 horas desde el último mensaje del cliente, con la información de tu negocio. Una persona puede tomar la conversación cuando quiera.' },
      { q: '¿Maya CRM responde los comentarios de Instagram?', a: 'No por ahora. La conexión aprobada por Meta cubre los mensajes directos, no los comentarios.' },
      { q: '¿Necesito una cuenta de empresa en Instagram?', a: 'Sí, una cuenta profesional (empresa o creador). Se cambia gratis desde la configuración de Instagram.' },
      { q: '¿Instagram cobra por mensaje?', a: 'No. A diferencia de WhatsApp, Meta no cobra los mensajes directos de Instagram.' },
    ],
    related: [META_PILLAR, 'bandeja-unificada', 'agentes-ia-whatsapp', 'crm-messenger'],
    sources: [META_IG_MESSAGING],
  },
  {
    slug: 'crm-messenger',
    kind: 'funcion',
    title: 'Messenger para empresas con IA y CRM | Maya CRM',
    description: 'Responde los mensajes de tu Página de Facebook desde una bandeja compartida, con agente de IA y ficha de contacto. Conexión oficial de Meta.',
    h1: 'Messenger para empresas: atiende tu Página de Facebook con IA y CRM',
    answer: 'Maya CRM conecta los mensajes de Messenger de tu Página de Facebook a una bandeja compartida, con la ficha de cada contacto y un agente de IA que responde dentro de las 24 horas. Usa la conexión oficial de Meta, sin intermediarios.',
    updated: UPDATED,
    published: UPDATED,
    sections: [
      {
        h2: 'Qué hace Maya CRM con Messenger',
        items: [
          'Los mensajes de tu Página llegan a la bandeja unificada junto con WhatsApp, Instagram y correo.',
          'Cada persona queda como contacto con origen Messenger y su historial.',
          'El agente de IA responde con tu información y deriva a una persona cuando hace falta.',
          'Botones, respuestas rápidas, preguntas frecuentes y menú para guiar la conversación.',
          'Los chats que vienen de anuncios quedan ligados al anuncio.',
        ],
      },
      {
        h2: 'Límites que conviene conocer',
        items: [
          'Solo mensajes: Maya CRM no gestiona comentarios de la Página ni formularios de anuncios.',
          'Messenger permite responder dentro de las 24 horas desde el último mensaje del cliente.',
          'Necesitas ser administrador de la Página de Facebook.',
        ],
      },
      {
        h2: 'Cómo se conecta',
        steps: [
          'En Configuración → Messenger inicias sesión con Facebook.',
          'Eliges la Página que quieres conectar.',
          'Maya CRM la suscribe a los mensajes y empiezan a llegar a la bandeja.',
        ],
      },
    ],
    faqs: [
      { q: '¿Puedo conectar varias Páginas de Facebook?', a: 'Sí. Cada Página conectada llega a la misma bandeja y puedes asignar sus conversaciones a distintos vendedores.' },
      { q: '¿El agente de IA responde en Messenger?', a: 'Sí, dentro de las 24 horas desde el último mensaje del cliente, igual que en WhatsApp e Instagram.' },
      { q: '¿Meta cobra los mensajes de Messenger?', a: 'No. Meta no cobra por mensaje en Messenger.' },
    ],
    related: [META_PILLAR, 'bandeja-unificada', 'crm-instagram', 'crm-whatsapp'],
    sources: [META_MESSENGER],
  },
];
