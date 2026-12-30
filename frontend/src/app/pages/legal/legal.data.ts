import { COMPANY } from '../../shared/company';

/** Documentos que también genera cada empresa (HU105). */
export type LegalDocKey = 'privacy' | 'terms' | 'deletion';
/** Los de la plataforma añaden cambios y devoluciones (HU136). */
export type PlatformDocKey = LegalDocKey | 'returns';

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export const LEGAL_CONTACT = {
  company: COMPANY.legalName,
  ruc: COMPANY.ruc,
  address: COMPANY.address,
  email: COMPANY.email,
};

const UPDATED = '5 de noviembre de 2026';

export const LEGAL_DOCS: Record<PlatformDocKey, LegalDoc> = {
  privacy: {
    title: 'Política de privacidad',
    updated: '30 de diciembre de 2026',
    intro:
      'Maya CRM es una plataforma de ventas y marketing que permite a las empresas atender a sus clientes por WhatsApp, Messenger, Instagram, correo y SMS desde una sola bandeja. Esta política explica qué datos tratamos, para qué y cómo puedes ejercer tus derechos, conforme a la Ley N.° 29733 de Protección de Datos Personales del Perú y a las condiciones de la plataforma de Meta.',
    sections: [
      {
        title: 'Quién es el responsable',
        paragraphs: [
          `El responsable del tratamiento es ${COMPANY.legalName}. Cada empresa que usa Maya CRM (el "cliente") es responsable de los datos de sus propios contactos; Maya CRM actúa como encargado y los trata solo para prestarle el servicio.`,
        ],
      },
      {
        title: 'Datos que tratamos',
        items: [
          'Datos de la cuenta: nombre, correo, teléfono y empresa de los usuarios que se registran en Maya CRM.',
          'Datos de contactos que el cliente carga o recibe: nombre, teléfono, correo, etiquetas, notas y el historial de conversaciones.',
          'Mensajes de WhatsApp, Messenger e Instagram que los contactos envían a las cuentas conectadas por el cliente, y las respuestas que se envían desde la plataforma.',
          'Datos técnicos: dirección IP, navegador y registros de uso para seguridad y prevención de abuso.',
        ],
      },
      {
        title: 'Datos que obtenemos de Meta (Facebook, Instagram y WhatsApp)',
        paragraphs: [
          'Cuando un cliente conecta su Página de Facebook, su cuenta profesional de Instagram o su cuenta de WhatsApp Business, Maya CRM recibe, con su autorización expresa:',
        ],
        items: [
          'La lista de Páginas que administra y el token de acceso de cada Página que decide conectar (pages_show_list).',
          'Los mensajes que las personas envían a esa Página o cuenta, su identificador de página (PSID o IGSID), nombre y foto de perfil públicos (pages_messaging, instagram_business_manage_messages).',
          'La suscripción a los webhooks de la Página para recibir esos mensajes en tiempo real (pages_manage_metadata).',
          'El nombre de usuario y datos básicos de la cuenta profesional de Instagram (instagram_business_basic).',
          'Los números, plantillas y mensajes de la cuenta de WhatsApp Business (whatsapp_business_management, whatsapp_business_messaging).',
          'El conjunto de datos (dataset) de esa cuenta de WhatsApp Business, si el cliente activa las conversiones, para registrar en él los eventos de sus anuncios (whatsapp_business_manage_events).',
        ],
      },
      {
        title: 'Datos que obtenemos de Google Calendar',
        paragraphs: [
          'Si un cliente conecta su Google Calendar, Maya CRM accede, con su autorización expresa, solo a lo necesario para agendar citas:',
        ],
        items: [
          'El correo y el nombre de la cuenta de Google que conecta, para mostrar qué calendario está en uso (openid, email, profile).',
          'Los horarios ocupados y libres, para ofrecer solo horas disponibles (calendar.freebusy). No leemos el título ni el contenido de sus otros eventos.',
          'La creación de las citas que se agendan desde Maya CRM, con su enlace de videollamada y la invitación a los asistentes (calendar.events).',
          'Los tokens de acceso, que guardamos cifrados. Al desconectar el calendario los borramos; el cliente también puede retirar el permiso en myaccount.google.com/permissions.',
          'Si el cliente activa la agenda en su asistente de inteligencia artificial, el proveedor de IA que eligió recibe los horarios disponibles y los datos de la cita, solo para responder en esa conversación.',
          'No vendemos estos datos, no los usamos para publicidad ni para entrenar modelos de inteligencia artificial, y nadie de nuestro equipo los lee salvo que el cliente lo autorice, por seguridad o por obligación legal.',
          'El uso que Maya CRM hace de la información recibida de las API de Google, y su transferencia a otras aplicaciones, cumple la Política de Datos del Usuario de los Servicios de API de Google, incluidos los requisitos de Uso Limitado.',
        ],
      },
      {
        title: 'Para qué usamos los datos',
        items: [
          'Mostrar las conversaciones en la bandeja del cliente y permitirle responderlas.',
          'Generar respuestas con los asistentes de inteligencia artificial que el cliente configura, solo con la información de su propia cuenta.',
          'Organizar contactos, oportunidades y campañas del cliente.',
          'Mantener la seguridad de la plataforma, prevenir fraude y cumplir obligaciones legales.',
        ],
        paragraphs: [
          'No vendemos datos personales ni los compartimos con terceros para sus propios fines. Los datos de los contactos de nuestros clientes y los que recibimos de Meta por las cuentas que ellos conectan se usan únicamente para prestarles el servicio, y no los usamos para nuestra propia publicidad.',
          'Si el cliente activa las conversiones de WhatsApp, enviamos a Meta, en su nombre, los eventos de los chats que llegaron desde sus anuncios (contacto, calificación y compra, con su valor) y el identificador del clic en el anuncio, para que mida y optimice esos anuncios. No incluimos el contenido de los mensajes, el nombre, el teléfono ni el correo.',
          'Si el cliente activa el público de compradores, subimos a su cuenta publicitaria de Meta el teléfono de sus compradores cifrado con SHA-256. El cliente puede desactivar ambas funciones cuando quiera.',
        ],
      },
      {
        title: 'Cookies y medición de nuestros anuncios',
        paragraphs: [
          'En nuestro sitio web usamos cookies necesarias para que funcione (sesión, idioma, moneda) y, solo si las aceptas en el aviso de cookies, el píxel de Meta y su API de conversiones para medir nuestros propios anuncios en Facebook e Instagram. La base es tu consentimiento; si no lo das, no se cargan ni se envía nada a Meta.',
          'Con ese mismo consentimiento usamos Google Analytics 4 para saber cuántas personas visitan nuestro sitio público, de dónde llegan y qué páginas ven. Google recibe las páginas visitadas, los clics a WhatsApp, el registro, tu dirección IP, tu navegador y sus propias cookies (_ga). No le enviamos tu correo ni tu teléfono, y no medimos nada dentro de la aplicación.',
          'Con tu consentimiento enviamos a Meta las páginas que visitas en nuestro sitio, los clics a WhatsApp y, si creas una cuenta, el registro y los pagos de tu suscripción. Tu correo, tu teléfono y el identificador de tu empresa viajan cifrados con SHA-256, junto con tu dirección IP, tu navegador y los identificadores de las cookies de Meta (_fbp y _fbc). Meta los usa para saber qué anuncio funcionó y mostrar nuestros anuncios a personas parecidas.',
          'También guardamos de qué campaña llegaste (parámetros UTM) para saber qué canales nos traen clientes. Puedes cambiar tu decisión cuando quieras con el enlace "Preferencias de cookies" al pie de esta página. Si ya creaste tu cuenta y no quieres que sigamos enviando a Meta los eventos de tu empresa (por ejemplo, los pagos), o quieres que borremos estos datos, escríbenos al correo de contacto.',
        ],
      },
      {
        title: 'Libro de Reclamaciones',
        paragraphs: [
          'Si registras un reclamo o una queja, usamos tu nombre, documento, domicilio, correo, teléfono y el detalle de tu hoja solo para atenderla. La ley nos obliga a conservarla al menos dos años, y a entregarla al INDECOPI si la pide.',
        ],
      },
      {
        title: 'Con quién compartimos datos',
        paragraphs: ['Solo con proveedores que necesitamos para operar el servicio, bajo acuerdos de confidencialidad:'],
        items: [
          'Infraestructura y base de datos: Amazon Web Services y MongoDB Atlas.',
          'Mensajería: Meta (WhatsApp, Messenger e Instagram) y proveedores de correo y SMS.',
          'Inteligencia artificial: OpenAI, Anthropic, DeepSeek, Groq o Google, según el asistente que configure el cliente. Se envía solo el contenido necesario para generar la respuesta.',
          'Seguridad: Cloudflare (protección contra bots).',
          'Medición de visitas de esta web: Google Analytics.',
          'Publicidad propia, solo con tu consentimiento: Meta Platforms (píxel y API de conversiones).',
        ],
      },
      {
        title: 'Cuánto tiempo guardamos los datos',
        paragraphs: [
          'Mientras la cuenta del cliente esté activa. Si el cliente desconecta un canal, borramos el token de acceso de inmediato. Si cierra su cuenta o lo solicita, eliminamos sus datos y los de sus contactos en un plazo máximo de 30 días, salvo lo que la ley obligue a conservar.',
        ],
      },
      {
        title: 'Seguridad',
        paragraphs: [
          'Los datos viajan cifrados (HTTPS), los accesos están protegidos por contraseña y roles, y cada empresa solo puede ver sus propios datos.',
        ],
      },
      {
        title: 'Tus derechos',
        paragraphs: [
          'Puedes pedir acceso, rectificación, cancelación u oposición al tratamiento de tus datos escribiendo al correo de contacto. Si eres contacto de una empresa que usa Maya CRM, también puedes dirigirte a esa empresa. Las instrucciones para borrar tus datos están en la página de eliminación de datos.',
        ],
      },
      {
        title: 'Cambios',
        paragraphs: ['Si cambiamos esta política, publicaremos la nueva versión en esta página con su fecha.'],
      },
    ],
  },

  terms: {
    title: 'Términos y Condiciones',
    updated: '23 de diciembre de 2026',
    intro:
      'Estas condiciones regulan la contratación y el uso de Maya CRM. Al contratar un plan o usar la plataforma las aceptas.',
    sections: [
      {
        title: '1. Quién presta el servicio',
        paragraphs: [
          'Maya CRM lo presta el proveedor identificado al pie de esta página, con sus datos de contacto.',
        ],
      },
      {
        title: '2. El servicio',
        paragraphs: [
          'Maya CRM es un software por suscripción que se usa desde el navegador. Permite gestionar contactos, conversaciones de WhatsApp, Messenger, Instagram, correo y SMS, asistentes de inteligencia artificial y campañas. Es un servicio digital: no hay entrega de productos físicos.',
          'Lo que incluye cada plan y sus límites están en la página de Precios. Antes de contratar puedes ver la demo.',
        ],
      },
      {
        title: '3. Precios y pagos',
        items: [
          'Los precios en soles se publican con su total con IGV. Los precios en dólares se muestran para clientes de otros países.',
          'Los planes se pagan por adelantado, cada mes, cada tres meses o cada año. El plan mensual se renueva solo hasta que lo canceles.',
          'Toda cuenta nueva incluye una implementación de pago único. En el plan mensual, hoy pagas la implementación y el plan se cobra desde el mes siguiente.',
          'Los pagos se procesan con Mercado Pago. No guardamos los datos de tu tarjeta.',
          'Emitimos boleta o factura electrónica según los datos que indiques.',
          'Los mensajes de la API oficial de WhatsApp los cobra Meta directamente a tu cuenta. No están incluidos en el plan.',
        ],
      },
      {
        title: '4. Cambios, cancelación y devoluciones',
        paragraphs: [
          'Puedes cambiar de plan o cancelar cuando quieras desde Configuración, en Mi plan. Al cancelar, el servicio sigue activo hasta el final del periodo pagado y no se vuelve a cobrar.',
          'Cuándo corresponde una devolución y cómo pedirla está en la Política de cambios y devoluciones, que forma parte de estos términos.',
        ],
      },
      {
        title: '5. Tu cuenta',
        items: [
          'Debes dar información veraz y mantener segura tu contraseña.',
          'Eres responsable de lo que hagan los usuarios de tu empresa dentro de la plataforma.',
        ],
      },
      {
        title: '6. Uso aceptable',
        items: [
          'Solo puedes contactar a personas que hayan dado su consentimiento, y debes respetar sus pedidos de no ser contactadas.',
          'Debes cumplir las políticas de WhatsApp Business, Messenger e Instagram, incluidas las ventanas de atención y el uso de plantillas aprobadas.',
          'No puedes enviar spam, contenido ilegal, engañoso u ofensivo, ni usar la plataforma para suplantar a otros.',
        ],
      },
      {
        title: '7. Canales de terceros',
        paragraphs: [
          'Las conexiones con Meta y otros proveedores dependen de ellos. Si un proveedor suspende o limita tu cuenta, el canal correspondiente dejará de funcionar en Maya CRM.',
        ],
      },
      {
        title: '8. Tus datos',
        paragraphs: [
          'Los datos que cargas siguen siendo tuyos. Los tratamos según la Política de privacidad y puedes exportarlos o pedir su eliminación.',
        ],
      },
      {
        title: '9. Propiedad intelectual',
        paragraphs: [
          'El software, la marca y los contenidos de Maya CRM son del proveedor. Tu plan te da derecho a usarlos mientras esté vigente, no a copiarlos ni revenderlos.',
        ],
      },
      {
        title: '10. Responsabilidad',
        paragraphs: [
          'Prestamos el servicio con diligencia, pero no garantizamos que esté libre de interrupciones. No somos responsables del contenido que envíes ni de decisiones tomadas a partir de respuestas generadas por inteligencia artificial. Nada de esto limita los derechos que la ley reconoce a los consumidores.',
        ],
      },
      {
        title: '11. Reclamos',
        paragraphs: [
          'Puedes registrar un reclamo o una queja en nuestro Libro de Reclamaciones virtual. Respondemos por escrito en un máximo de 15 días hábiles.',
        ],
      },
      {
        title: '12. Cambios a estos términos y ley aplicable',
        paragraphs: [
          'Si cambiamos estos términos, publicaremos la nueva versión en esta página con su fecha. No afectan al periodo que ya pagaste. Se rigen por las leyes del Perú.',
        ],
      },
    ],
  },

  returns: {
    title: 'Política de cambios y devoluciones',
    updated: '23 de diciembre de 2026',
    intro:
      'Maya CRM es un servicio digital por suscripción: no hay productos físicos que cambiar. Aquí te explicamos cómo cambiar de plan, cómo cancelar y cuándo te devolvemos el dinero.',
    sections: [
      {
        title: 'Cambios de plan',
        items: [
          'Subir de plan: se aplica al confirmarse el pago. Pagas solo la diferencia por los días que quedan de tu periodo.',
          'Bajar de plan: se aplica al terminar el periodo que ya pagaste.',
          'Lo haces tú desde Configuración, en Mi plan.',
        ],
      },
      {
        title: 'Cancelación',
        paragraphs: [
          'Cancelas cuando quieras desde Configuración, en Mi plan, sin penalidad. Tu cuenta sigue activa hasta el final del periodo pagado y no se vuelve a cobrar. Hasta esa fecha puedes reactivarla.',
        ],
      },
      {
        title: 'Cuándo te devolvemos el dinero',
        items: [
          'Te cobramos dos veces o un monto equivocado: devolvemos lo cobrado de más.',
          'No pudimos activar o prestar el servicio contratado por una causa nuestra: devolvemos lo pagado por lo que no recibiste.',
          'Lo que recibiste no corresponde a lo ofrecido y no pudimos corregirlo.',
          'Pagaste la implementación y aún no la hemos iniciado: devolvemos su importe completo.',
        ],
      },
      {
        title: 'Cuándo no corresponde',
        items: [
          'Por el tiempo restante de un periodo cuando cancelas antes de que termine y el servicio funcionó como se ofreció.',
          'Por la parte de la implementación que ya se realizó.',
          'Por créditos de IA o envíos de campaña ya consumidos.',
          'Por los mensajes de WhatsApp: los cobra Meta, no Maya CRM.',
        ],
      },
      {
        title: 'Cómo pedir una devolución',
        items: [
          'Escríbenos al correo de contacto desde el correo de tu cuenta, con la fecha del pago, el monto y el motivo.',
          'Te respondemos en un máximo de 15 días hábiles.',
          'Si corresponde, devolvemos el dinero por Mercado Pago al mismo medio con el que pagaste. Cuándo lo verás depende de tu banco o tarjeta.',
          'Si ya emitimos boleta o factura, emitimos la nota de crédito.',
        ],
      },
      {
        title: 'Compras a empresas que usan Maya CRM',
        paragraphs: [
          'Si compraste un producto, un servicio o una entrada a una empresa que atiende con Maya CRM, el cambio o la devolución los resuelve esa empresa, según sus propias condiciones.',
        ],
      },
      {
        title: 'Tus derechos',
        paragraphs: [
          'Esta política no limita los derechos que te da el Código de Protección y Defensa del Consumidor (Ley N.° 29571). Si no estás conforme, puedes usar nuestro Libro de Reclamaciones.',
        ],
      },
    ],
  },

  deletion: {
    title: 'Eliminación de datos',
    updated: UPDATED,
    intro:
      'Puedes eliminar en cualquier momento los datos que Maya CRM obtuvo de Facebook, Instagram o WhatsApp, y los datos de tu cuenta.',
    sections: [
      {
        title: 'Si conectaste una Página o cuenta en Maya CRM',
        items: [
          'Entra a Maya CRM y ve a Configuración.',
          'Abre la pestaña del canal (Messenger, Instagram o WhatsApp) y pulsa el ícono de eliminar en la cuenta. El token de acceso se borra al instante y dejamos de recibir sus mensajes.',
          'Para borrar también contactos y conversaciones, escríbenos al correo de contacto desde el correo de tu cuenta.',
        ],
      },
      {
        title: 'Quitar el acceso desde Facebook o Instagram',
        items: [
          'En Facebook, ve a Configuración y privacidad > Configuración > Integraciones comerciales (o Apps y sitios web).',
          'En Instagram, ve a Configuración > Apps y sitios web.',
          'Busca "Maya IA" y pulsa Eliminar. Meta revoca de inmediato los permisos de la app y nos avisa: desactivamos la cuenta en Maya CRM, borramos su token y avisamos a los administradores de la empresa.',
          'Si además pides a Meta que borre tus datos, también borramos el usuario y el nombre de la Página o cuenta, y te damos un código para consultar el estado de la solicitud.',
        ],
      },
      {
        title: 'Qué pasa con las conversaciones',
        paragraphs: [
          'Las conversaciones y los contactos pertenecen a la empresa que usa Maya CRM y se conservan en su Bandeja aunque se quite el acceso o se elimine la cuenta, para que pueda cumplir con sus clientes. Para borrarlos, escríbenos al correo de contacto o pídeselo a esa empresa.',
        ],
      },
      {
        title: 'Si eres contacto de una empresa que usa Maya CRM',
        paragraphs: [
          'Escríbenos al correo de contacto indicando tu nombre, el teléfono o perfil con el que escribiste y la empresa. También puedes pedírselo directamente a esa empresa.',
        ],
      },
      {
        title: 'Plazo',
        paragraphs: [
          'Confirmamos la solicitud por correo y eliminamos los datos en un plazo máximo de 30 días, salvo lo que la ley obligue a conservar.',
        ],
      },
    ],
  },
};
