import type { LegalDoc, LegalDocKey } from './legal.data';

/** Lo que la API pública devuelve de la empresa (HU105). */
export interface PublicLegalProfile {
  slug: string;
  name: string;
  legalName: string;
  ruc?: string;
  address: string;
  privacyEmail: string;
  website?: string;
  retentionMonths: number;
  updatedAt: string;
}

/** Ruta pública de cada documento de una empresa. */
export const TENANT_LEGAL_SEGMENT: Record<LegalDocKey, string> = {
  privacy: 'privacidad',
  terms: 'terminos',
  deletion: 'eliminacion-datos',
};

function longDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(d);
}

function months(n: number): string {
  return n === 1 ? '1 mes' : `${n} meses`;
}

/**
 * Textos de privacidad, términos y eliminación de datos de una empresa que usa
 * Maya CRM (HU105). La empresa es la responsable del tratamiento y Maya CRM,
 * el encargado. Las páginas de Maya siguen en `legal.data.ts`, sin cambios.
 */
export function buildTenantLegalDocs(p: PublicLegalProfile): Record<LegalDocKey, LegalDoc> {
  const who = p.ruc ? `${p.legalName} (RUC ${p.ruc})` : p.legalName;
  const updated = longDate(p.updatedAt);
  const keep = months(p.retentionMonths);
  const site = p.website ? ` y en ${p.website}` : '';

  return {
    privacy: {
      title: 'Política de privacidad',
      updated,
      intro: `Esta política explica cómo ${who} trata los datos personales de las personas que se comunican con nosotros por WhatsApp${site}, conforme a la Ley N.° 29733 de Protección de Datos Personales del Perú y a las condiciones de WhatsApp Business de Meta.`,
      sections: [
        {
          title: 'Quién es el responsable',
          paragraphs: [
            `El responsable del tratamiento es ${who}, con domicilio en ${p.address}. Puedes escribirnos a ${p.privacyEmail} para cualquier consulta sobre tus datos.`,
          ],
        },
        {
          title: 'Datos que tratamos',
          items: [
            'Tu número de teléfono, tu nombre y tu foto de perfil de WhatsApp.',
            'Los mensajes, audios, imágenes y documentos que nos envías y las respuestas que te damos.',
            'Los datos que nos des durante la conversación para atender tu pedido o consulta (por ejemplo, correo, dirección o productos de interés).',
          ],
        },
        {
          title: 'Para qué usamos tus datos',
          items: [
            'Responder tus consultas y atender tus pedidos, reservas o compras.',
            'Darte seguimiento comercial y enviarte información de nuestros productos o servicios cuando lo hayas aceptado.',
            'Medir y mejorar nuestros anuncios en Facebook e Instagram, si llegaste desde uno de ellos o nos compraste.',
            'Cumplir obligaciones legales y mantener la seguridad de nuestras comunicaciones.',
          ],
          paragraphs: [
            'No vendemos tus datos personales. Puedes pedirnos en cualquier momento que dejemos de enviarte mensajes comerciales pidiéndonoslo en el mismo chat o escribiendo al correo de contacto.',
          ],
        },
        {
          title: 'Con quién compartimos tus datos',
          paragraphs: ['Solo con los proveedores que necesitamos para comunicarnos contigo, que actúan como encargados del tratamiento por nuestra cuenta:'],
          items: [
            'Meta Platforms (WhatsApp Business), que transmite los mensajes.',
            'Meta Platforms (anuncios): si llegaste desde uno de nuestros anuncios, podemos informarle que nos escribiste o compraste, con el valor de la compra y el identificador del clic. Si nos compraste, también podemos enviarle tu teléfono cifrado con SHA-256 para nuestros públicos de anuncios. No le enviamos con ese fin el contenido de tus mensajes.',
            'Maya CRM (Maya IA, Perú), la plataforma en la que gestionamos las conversaciones y los contactos. Puede usar asistentes de inteligencia artificial para ayudarnos a responder, solo con el contenido necesario para ello.',
            'Proveedores de infraestructura en la nube de esa plataforma (Amazon Web Services y MongoDB Atlas).',
          ],
        },
        {
          title: 'Cuánto tiempo guardamos tus datos',
          paragraphs: [
            `Conservamos tus datos mientras mantengamos una relación contigo y, después, hasta ${keep} desde tu último contacto, salvo que la ley nos obligue a guardarlos más tiempo o que pidas antes su eliminación.`,
          ],
        },
        {
          title: 'Seguridad',
          paragraphs: [
            'Los mensajes viajan cifrados y el acceso a la plataforma está protegido por usuario, contraseña y roles. Solo el personal que te atiende puede ver tus conversaciones.',
          ],
        },
        {
          title: 'Tus derechos',
          paragraphs: [
            `Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición (ARCO) escribiendo a ${p.privacyEmail}. Si consideras que no atendimos tu pedido, puedes acudir a la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.`,
            'Para borrar tus datos, sigue las instrucciones de nuestra página de eliminación de datos.',
          ],
        },
        {
          title: 'Cambios',
          paragraphs: ['Si cambiamos esta política, publicaremos la nueva versión en esta misma página con su fecha.'],
        },
      ],
    },

    terms: {
      title: 'Términos del servicio',
      updated,
      intro: `Estos términos regulan la atención que ${who} brinda a través de WhatsApp. Al escribirnos aceptas estas condiciones.`,
      sections: [
        {
          title: 'El servicio',
          paragraphs: [
            'Por este canal respondemos consultas, damos información de nuestros productos o servicios y atendemos pedidos. Algunas respuestas pueden generarse con ayuda de asistentes de inteligencia artificial y son revisadas por nuestro equipo cuando es necesario.',
          ],
        },
        {
          title: 'Uso del canal',
          items: [
            'Usa el canal para comunicarte con nosotros de buena fe. No envíes contenido ilegal, ofensivo o que infrinja derechos de terceros.',
            'No compartas por este medio contraseñas, datos completos de tarjetas ni otra información que no te hayamos pedido.',
            'Podemos dejar de responder o bloquear a quien haga un uso abusivo del canal.',
          ],
        },
        {
          title: 'Mensajes que te enviamos',
          paragraphs: [
            'Solo te enviaremos mensajes comerciales si nos diste tu consentimiento. Puedes pedirnos en cualquier momento, en el mismo chat, que dejemos de enviártelos.',
          ],
        },
        {
          title: 'Información y precios',
          paragraphs: [
            'La información y los precios que damos por WhatsApp son referenciales hasta que confirmamos tu pedido. Las condiciones de cada compra o servicio se confirman en la conversación o en el comprobante.',
          ],
        },
        {
          title: 'Disponibilidad',
          paragraphs: [
            'WhatsApp es un servicio de Meta. No respondemos por interrupciones del servicio de WhatsApp o de tu proveedor de internet.',
          ],
        },
        {
          title: 'Tus datos',
          paragraphs: ['Tratamos tus datos según nuestra Política de privacidad.'],
        },
        {
          title: 'Ley aplicable',
          paragraphs: ['Estos términos se rigen por las leyes del Perú.'],
        },
      ],
    },

    deletion: {
      title: 'Eliminación de datos',
      updated,
      intro: `Puedes pedir en cualquier momento que ${who} borre los datos que tiene de ti, incluidas tus conversaciones de WhatsApp.`,
      sections: [
        {
          title: 'Cómo pedirlo',
          items: [
            'Completa el formulario de esta página con el teléfono o el correo con el que te comunicaste con nosotros.',
            'Guarda el código de seguimiento que te mostramos: con él puedes consultar el estado de tu solicitud.',
            `También puedes pedirlo escribiendo a ${p.privacyEmail}.`,
          ],
        },
        {
          title: 'Qué borramos',
          items: [
            'Tus datos de contacto y las notas y oportunidades asociadas a ti.',
            'Tus conversaciones y los mensajes, imágenes, audios y documentos que nos enviaste.',
          ],
          paragraphs: [
            'Conservaremos solo lo que la ley nos obligue a guardar (por ejemplo, comprobantes de pago).',
          ],
        },
        {
          title: 'Plazo',
          paragraphs: [
            'Revisamos cada solicitud y borramos los datos en un plazo máximo de 30 días. El estado de tu solicitud cambia a "Completada" cuando terminamos.',
          ],
        },
      ],
    },
  };
}
