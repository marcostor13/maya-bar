import { ContentPage } from '../content.model';
import { WA_PERU, fmtUsd as usd } from '../facts';

/**
 * HU95: glosario de WhatsApp Business y ventas por chat. Definiciones cortas y
 * citables (las IA las extraen tal cual); los datos de Meta, de su
 * documentación vigente desde el 1-oct-2026.
 */
const PUBLISHED = '2026-11-28';
const META_PRICING = { label: 'Meta: precios de WhatsApp Business Platform', url: WA_PERU.source };
const META_LIMITS = {
  label: 'Meta: límites de mensajes',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits',
};
const META_TEMPLATES = {
  label: 'Meta: categorización de plantillas',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization',
};
const META_COEXISTENCE = {
  label: 'Meta: registrar usuarios de la app de WhatsApp Business (coexistencia)',
  url: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users',
};

export const GLOSSARY_PAGES: ContentPage[] = [
  {
    slug: 'guias/glosario-whatsapp-business',
    kind: 'guia',
    title: 'Glosario de WhatsApp Business API y ventas por chat',
    description: 'Qué significan API oficial, plantilla, ventana de 24 horas, mensaje de servicio, límite de mensajes, agente de IA y otros términos, en lenguaje simple.',
    h1: 'Glosario de WhatsApp Business: los términos que necesitas para vender por chat',
    answer: 'Este glosario define en una o dos frases los términos de WhatsApp Business para vender por chat: API oficial, plantilla, ventana de 24 horas, mensaje de servicio, límite de mensajes, calificación de calidad, CRM, lead y agente de IA. Las reglas de cobro son las de Meta vigentes desde el 1 de octubre de 2026.',
    updated: '2026-12-03',
    published: PUBLISHED,
    sections: [
      {
        h2: 'WhatsApp Business y la API oficial',
        items: [
          'WhatsApp Business (app): la aplicación gratuita del celular para negocios. Sirve para un teléfono y sus dispositivos vinculados; no tiene plantillas ni campañas oficiales.',
          'API oficial de WhatsApp (WhatsApp Business Platform o Cloud API): la conexión que Meta da a las empresas para atender un número desde un sistema, con varios agentes, plantillas y envíos masivos. Se paga a Meta por mensaje entregado.',
          'Portafolio de negocio: la cuenta de la empresa en Meta (antes Business Manager) de la que cuelgan los números, las páginas y los métodos de pago.',
          'Nombre visible: el nombre del negocio que ven los clientes en el chat; Meta lo revisa antes de aprobarlo.',
          'Cuenta de WhatsApp Business (WABA): la cuenta de mensajes dentro del portafolio a la que pertenecen los números de la API y las plantillas.',
          'Registro insertado (Embedded Signup): la ventana de Meta que se abre desde un CRM para conectar un número a la API sin configurar nada a mano.',
          'Coexistencia: la opción de Meta para usar el mismo número en la app de WhatsApp Business del celular y en la Cloud API a la vez.',
          'Verificación del negocio: la revisión con la que Meta confirma que la empresa existe; es uno de los caminos para subir el límite de envío.',
          'Webhook: el aviso automático que Meta envía al sistema cada vez que llega un mensaje o cambia el estado de uno enviado (entregado, leído, fallido).',
          'Proveedor de tecnología (Tech Provider): una empresa de software, como un CRM, cuya app Meta revisó y aprobó para que otras empresas conecten sus propias cuentas de WhatsApp, Instagram o Messenger sin un intermediario.',
          'WhatsApp Web o extensiones: herramientas que automatizan la app de WhatsApp desde el navegador. Meta no las autoriza para empresas y el número puede quedar bloqueado; la alternativa es la API oficial.',
        ],
      },
      {
        h2: '¿Qué diferencia hay entre WhatsApp Business y la API de WhatsApp?',
        paragraphs: [
          'La app de WhatsApp Business es para atender desde un teléfono, y la API oficial es para atender el mismo número desde un sistema con todo el equipo. La app es gratis y no cobra por mensaje; la API cobra por mensaje entregado, pero permite plantillas para escribir primero, campañas masivas, agentes de IA e integraciones con un CRM.',
          'Con la coexistencia no hay que elegir una sola: Meta permite conectar a la Cloud API un número que sigue en la app (versión 2.24.17 o posterior), sincronizando los contactos y los chats individuales de los últimos seis meses. Los chats en grupo no pasan a la API y los mensajes temporales se desactivan. En Maya CRM, este camino es la opción "Conectar número de la app WhatsApp Business".',
        ],
      },
      {
        h2: 'Mensajes y cobros',
        items: [
          'Plantilla: un mensaje aprobado por Meta que la empresa usa para escribir primero o para escribir cuando ya pasaron 24 horas desde el último mensaje del cliente.',
          'Categorías de plantilla: marketing (promociones, invitaciones), utilidad (confirmaciones, recordatorios, estado de un pedido) y autenticación (códigos de verificación). Cada una tiene su precio por país.',
          'Ventana de servicio de 24 horas: el plazo que abre cada mensaje del cliente; dentro de él la empresa puede responder con texto libre.',
          'Mensaje de servicio: una respuesta libre dentro de la ventana de 24 horas. Desde el 1 de octubre de 2026, Meta da 1.000 gratis al mes por número y cobra desde el 1.001.',
          'Ventana gratuita de punto de entrada: cuando un cliente escribe desde un anuncio de clic a WhatsApp y la empresa responde dentro de 24 horas, Meta no cobra los mensajes durante hasta 7 días.',
          'Anuncio de clic a WhatsApp: un anuncio de Facebook o Instagram cuyo botón abre un chat de WhatsApp con la empresa.',
          'Mensaje entregado: el que llegó al teléfono del cliente. Meta cobra por mensaje entregado, no por mensaje enviado.',
          'Niveles de volumen: los descuentos de Meta para utilidad y autenticación cuando una empresa envía muchos mensajes de esas categorías en el mes.',
          'Variable de plantilla: el espacio que se llena al enviar, como el nombre del cliente o la fecha de una cita.',
          'Reclasificación de plantilla: el cambio de categoría que hace Meta cuando una plantilla aprobada como utilidad tiene contenido promocional; pasa a marketing y se cobra como tal.',
        ],
      },
      {
        h2: '¿Cuándo cobra Meta un mensaje de WhatsApp?',
        paragraphs: [
          `Meta cobra cuando la empresa entrega una plantilla fuera de una ventana gratuita o cuando pasa de los 1.000 mensajes de servicio del mes; no cobra lo que escribe el cliente. En Perú, la tarifa de lista vigente desde el ${WA_PERU.effective} es ${usd(WA_PERU.marketing)} por mensaje de marketing y ${usd(WA_PERU.utility)} por mensaje de utilidad o de autenticación.`,
          'El país que cuenta es el del cliente que recibe el mensaje, según el prefijo de su número. Meta solo cambia sus tarifas el primer día de cada trimestre, así que un presupuesto mensual se mantiene estable dentro de un mismo trimestre.',
        ],
        table: {
          head: ['Situación', '¿Se cobra?'],
          rows: [
            ['El cliente te escribe', 'No'],
            ['Respondes dentro de 24 horas (hasta 1.000 al mes por número)', 'No'],
            ['Respondes dentro de 24 horas, desde el mensaje de servicio 1.001 del mes', 'Sí, tarifa de servicio'],
            ['Escribes primero o después de 24 horas con una plantilla', 'Sí, según su categoría'],
            ['Respondes a quien llegó por un anuncio de clic a WhatsApp, dentro de la ventana gratuita', 'No, hasta 7 días'],
          ],
          note: 'Reglas de cobro de Meta vigentes desde el 1 de octubre de 2026.',
        },
      },
      {
        h2: 'Envíos masivos y calidad',
        items: [
          'Límite de mensajes: cuántos clientes distintos puede contactar la empresa con plantillas en 24 horas. Es del portafolio, empieza en 250 y sube por niveles hasta ilimitado.',
          'Calificación de calidad: la medida que Meta muestra para cada número según cómo reaccionan los clientes (bloqueos, reportes). Si baja, Meta puede limitar los envíos.',
          'Consentimiento (opt-in): la aceptación del cliente para recibir mensajes de la empresa, por ejemplo en un formulario o en una compra.',
          'Lista de no contactar: los contactos que pidieron no recibir más mensajes y que una campaña debe saltarse.',
          'Campaña masiva: el envío de una misma plantilla a una lista o segmento de contactos, con variables para personalizar cada mensaje.',
          'Segmento: un grupo de contactos que comparten algo (etapa, etiqueta, ciudad, fecha de la última compra) y que recibe una campaña pensada para él.',
          'Aumento automático: la subida del límite de mensajes que Meta hace por su cuenta, de 2.000 a 10.000, 100.000 e ilimitado, según la calidad de los envíos.',
        ],
      },
      {
        h2: '¿Cuántos mensajes puedo enviar al día por WhatsApp?',
        paragraphs: [
          'Con la API oficial, un portafolio nuevo puede escribir con plantillas a 250 personas distintas en 24 horas; las respuestas dentro de la ventana de servicio no cuentan para ese límite. El límite es del portafolio de negocio y lo comparten todos sus números.',
          'Para subir a 2.000, Meta pide completar un recorrido de aumento: verificar el negocio o enviar 2.000 plantillas con calidad alta a personas distintas en 30 días. Desde ahí el límite sube solo a 10.000, 100.000 e ilimitado si la calidad de los mensajes se mantiene.',
        ],
      },
      {
        h2: 'Ventas y CRM',
        items: [
          'CRM: el sistema donde una empresa guarda a sus clientes y oportunidades, con el historial de conversaciones, etapas y tareas de seguimiento.',
          'Lead: una persona que mostró interés (escribió, llenó un formulario, respondió un anuncio) y todavía no compra.',
          'Embudo o pipeline: las etapas por las que pasa una oportunidad, desde el primer contacto hasta la venta.',
          'Bandeja unificada: una sola pantalla donde llegan los mensajes de WhatsApp, Instagram y Messenger de todo el equipo.',
          'Reparto por turnos (round-robin): la asignación automática de cada lead nuevo al siguiente vendedor disponible.',
          'Agente de IA: un asistente que responde solo a los clientes con la información del negocio y pasa la conversación a una persona cuando hace falta.',
          'Base de conocimiento: los documentos (precios, servicios, políticas) con los que responde el agente de IA.',
          'Tiempo de primera respuesta: lo que tarda la empresa en contestar el primer mensaje de un lead; mientras más corto, más probable que la conversación siga.',
          'Seguimiento: el mensaje o la tarea que retoma una conversación que quedó sin respuesta, para que el lead no se enfríe.',
          'Etiqueta: una marca que se pone a un contacto o conversación (por ejemplo "cotizado" o "pidió catálogo") para filtrar y segmentar después.',
        ],
      },
      {
        h2: '¿Qué hace un agente de IA en WhatsApp?',
        paragraphs: [
          'Un agente de IA responde a los clientes en WhatsApp sin que intervenga una persona, usando la información que la empresa le da: precios, servicios, horarios y políticas. Sirve para contestar al instante las preguntas repetidas, también fuera de horario, y para pasar la conversación a un vendedor cuando el cliente está listo para comprar o pide hablar con alguien.',
          'Sus respuestas dentro de la ventana de 24 horas son mensajes de servicio y se cobran igual que las de una persona. La excepción son los mensajes del agente propio de Meta (Meta Business Agent), que Meta cobra aparte por los tokens que consume.',
        ],
      },
    ],
    faqs: [
      { q: '¿Qué diferencia hay entre WhatsApp Business y la API de WhatsApp?', a: 'La app es para un teléfono y no tiene plantillas ni campañas oficiales. La API oficial permite que todo un equipo atienda el mismo número desde un sistema, con plantillas aprobadas y envíos masivos, y se paga a Meta por mensaje.' },
      { q: '¿Qué es una plantilla de WhatsApp?', a: 'Un mensaje aprobado por Meta que sirve para escribir primero a un cliente o para escribirle cuando ya pasaron 24 horas desde su último mensaje.' },
      { q: '¿Qué es la ventana de 24 horas?', a: 'El plazo que abre cada mensaje del cliente: durante esas 24 horas la empresa puede responder con texto libre; después necesita una plantilla.' },
      { q: '¿Qué es un mensaje de servicio?', a: 'Una respuesta libre dentro de la ventana de 24 horas. Meta da 1.000 gratis al mes por número y cobra desde el mensaje 1.001.' },
    ],
    related: ['guias/ventana-24-horas-whatsapp', 'guias/plantillas-whatsapp-aprobadas', 'guias/limites-envio-whatsapp-api', 'guias/costo-mensajes-whatsapp-peru'],
    sources: [META_PRICING, META_LIMITS, META_TEMPLATES, META_COEXISTENCE],
  },
];
