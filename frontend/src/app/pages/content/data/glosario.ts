import { ContentPage } from '../content.model';
import { WA_PERU } from '../facts';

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

export const GLOSSARY_PAGES: ContentPage[] = [
  {
    slug: 'guias/glosario-whatsapp-business',
    kind: 'guia',
    title: 'Glosario de WhatsApp Business API y ventas por chat',
    description: 'Qué significan API oficial, plantilla, ventana de 24 horas, mensaje de servicio, límite de mensajes, agente de IA y otros términos, en lenguaje simple.',
    h1: 'Glosario de WhatsApp Business: los términos que necesitas para vender por chat',
    answer: 'Este glosario explica en una o dos frases los términos que aparecen al usar WhatsApp para vender: la API oficial, las plantillas y sus categorías, la ventana de 24 horas, la ventana gratuita de los anuncios, los mensajes de servicio, los límites de envío, la calificación de calidad, el CRM, el lead, el embudo y el agente de IA. Las reglas de cobro corresponden a las de Meta vigentes desde el 1 de octubre de 2026.',
    updated: PUBLISHED,
    published: PUBLISHED,
    sections: [
      {
        h2: 'WhatsApp Business y la API oficial',
        items: [
          'WhatsApp Business (app): la aplicación gratuita del celular para negocios. Sirve para un teléfono y sus dispositivos vinculados; no tiene plantillas ni campañas oficiales.',
          'API oficial de WhatsApp (WhatsApp Business Platform o Cloud API): la conexión que Meta da a las empresas para atender un número desde un sistema, con varios agentes, plantillas y envíos masivos. Se paga a Meta por mensaje entregado.',
          'Portafolio de negocio: la cuenta de la empresa en Meta (antes Business Manager) de la que cuelgan los números, las páginas y los métodos de pago.',
          'Nombre visible: el nombre del negocio que ven los clientes en el chat; Meta lo revisa antes de aprobarlo.',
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
        ],
      },
      {
        h2: 'Envíos masivos y calidad',
        items: [
          'Límite de mensajes: cuántos clientes distintos puede contactar la empresa con plantillas en 24 horas. Es del portafolio, empieza en 250 y sube por niveles hasta ilimitado.',
          'Calificación de calidad: la medida que Meta muestra para cada número según cómo reaccionan los clientes (bloqueos, reportes). Si baja, Meta puede limitar los envíos.',
          'Consentimiento (opt-in): la aceptación del cliente para recibir mensajes de la empresa, por ejemplo en un formulario o en una compra.',
          'Lista de no contactar: los contactos que pidieron no recibir más mensajes y que una campaña debe saltarse.',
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
    sources: [META_PRICING, META_LIMITS],
  },
];
