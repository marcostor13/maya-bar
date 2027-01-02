/**
 * HU153: guías ya publicadas que citaban los planes retirados o mostraban notas
 * internas «[VERIFICAR …]». Cada par es [texto publicado, texto nuevo]; vacío = se quita.
 * Solo se cambia lo que coincide letra por letra: lo editado a mano se respeta.
 */
export const GUIDE_FIXES: Record<string, [string, string][]> = {
  'guias/crm-para-gimnasios': [
    [
      'Toda cuenta nueva incluye una implementación obligatoria de pago único: Puesta en marcha a S/ 490 + IGV o Implementación Pro a S/ 1490 + IGV. En pago mensual, hoy se paga solo la implementación y el plan empieza a cobrarse desde el mes siguiente. En pago anual pagas 10 meses y recibes 12; en trimestral tienes 5 % menos.',
      'Toda cuenta nueva incluye una implementación obligatoria de pago único: Puesta en marcha a S/ 990 + IGV o Implementación Pro a S/ 1990 + IGV. En pago mensual, hoy se paga solo la implementación y el plan empieza a cobrarse desde el mes siguiente. En pago anual pagas 10 meses y recibes 12; en trimestral tienes 5 % menos.',
    ],
    [
      'Inicia (S/ 99 + IGV al mes): 2 usuarios, 1 número de WhatsApp, 2000 contactos, 1 agente de IA, 500 créditos de IA al mes y 1 evento activo. Sirve para un gimnasio de una sede con recepción y un asesor.',
      'Recepción IA (S/ 449 + IGV al mes): 5 usuarios, 1 número de WhatsApp, 15 000 contactos, 1 agente de IA, 3000 créditos de IA al mes y eventos sin límite. Sirve para un gimnasio de una sede con recepción y asesores.',
    ],
    [
      'Crece (S/ 249 + IGV al mes): 5 usuarios, 2 números de WhatsApp, 15 000 contactos, 3 agentes de IA, 3000 créditos de IA al mes y eventos sin límite. Encaja con gimnasios con más volumen en enero o con dos sedes.',
      'Clínica (S/ 799 + IGV al mes): 12 usuarios, 5 números de WhatsApp, 60 000 contactos, agentes de IA sin límite y 10 000 créditos de IA al mes. Suma campañas masivas de WhatsApp y varias sedes; pese al nombre, sirve para cualquier rubro.',
    ],
    [
      'Escala (S/ 549 + IGV al mes): 12 usuarios, 5 números de WhatsApp, 60 000 contactos, agentes de IA sin límite y 10 000 créditos de IA al mes. Pensado para cadenas con varias sedes.',
      '',
    ],
  ],
  'guias/crm-mas-usados-peru': [
    [
      'El punto a revisar es el chat: en muchos de ellos WhatsApp se conecta mediante integraciones o complementos, a veces de terceros, y eso suma costo y configuración. Además, la mayoría cobra en dólares y factura desde el extranjero [VERIFICAR para cada proveedor], lo que importa si necesitas factura electrónica peruana para tu contabilidad.',
      'El punto a revisar es el chat: en muchos de ellos WhatsApp se conecta mediante integraciones o complementos, a veces de terceros, y eso suma costo y configuración. Además, confirma con cada proveedor en qué moneda cobra y desde qué país factura: importa si necesitas factura electrónica peruana para tu contabilidad.',
    ],
    [
      'Maya CRM es una de las opciones de CRM de WhatsApp pensadas para Perú: usa la API oficial de Meta (Cloud API) sin recargo sobre los mensajes, reúne WhatsApp, Instagram y Messenger en una bandeja e incluye agentes de IA, campañas, formularios, eventos con entradas y embudo de ventas. Cobra en soles con boleta o factura electrónica, por Mercado Pago (tarjeta o Yape), sin permanencia. Los planes van desde Inicia (S/ 99 + IGV al mes, 2 usuarios y 1 número) hasta Escala (S/ 549 + IGV al mes, 12 usuarios y 5 números), más una implementación obligatoria de pago único desde S/ 490 + IGV. No tiene prueba gratis, pero puedes ver la demo o pedir una demo guiada de 30 minutos.',
      'Maya CRM es una de las opciones de CRM de WhatsApp pensadas para Perú: usa la API oficial de Meta (Cloud API) sin recargo sobre los mensajes, reúne WhatsApp, Instagram y Messenger en una bandeja e incluye agentes de IA, campañas, formularios, eventos con entradas y embudo de ventas. Cobra en soles con boleta o factura electrónica, por Mercado Pago (tarjeta o Yape), sin permanencia. Los planes van desde Recepción IA (S/ 449 + IGV al mes, 5 usuarios y 1 número) hasta Clínica (S/ 799 + IGV al mes, 12 usuarios, 5 números y campañas masivas de WhatsApp), más una implementación obligatoria de pago único desde S/ 990 + IGV. No tiene prueba gratis, pero puedes ver la demo o pedir una demo guiada de 30 minutos.',
    ],
  ],
  'guias/alternativa-labsmobile-sms-o-whatsapp-api': [
    [
      'Meta cobra principalmente por las plantillas que envías, con precios distintos según la categoría (marketing, utilidad, autenticación) y el país del destinatario. Las respuestas dentro de la ventana de 24 horas tienen un tratamiento diferente [VERIFICAR las tarifas y reglas vigentes de Meta para Perú]. Puedes estimarlo con la calculadora de costo de WhatsApp del sitio.',
      'Meta cobra principalmente por las plantillas que envías, con precios distintos según la categoría (marketing, utilidad, autenticación) y el país del destinatario. Las respuestas dentro de la ventana de 24 horas tienen un tratamiento diferente: revisa las tarifas vigentes en la página de Meta. Puedes estimarlo con la calculadora de costo de WhatsApp del sitio.',
    ],
    [
      'En Maya CRM, Meta te cobra sus mensajes directamente, sin recargo de Maya. Aparte pagas el plan: Inicia cuesta S/ 99 + IGV al mes (2 usuarios, 1 número de WhatsApp, 1 agente de IA), Crece S/ 249 + IGV (5 usuarios, 2 números, 3 agentes de IA) y Escala S/ 549 + IGV (12 usuarios, 5 números, agentes de IA sin límite); Empresa tiene precio a medida. Toda cuenta nueva incluye una implementación obligatoria de pago único: Puesta en marcha (S/ 490 + IGV) o Implementación Pro (S/ 1490 + IGV). No hay permanencia y puedes pagar con tarjeta o Yape, con boleta o factura electrónica.',
      'En Maya CRM, Meta te cobra sus mensajes directamente, sin recargo de Maya. Aparte pagas el plan: Recepción IA cuesta S/ 449 + IGV al mes (5 usuarios, 1 número de WhatsApp, 1 agente de IA) y Clínica S/ 799 + IGV (12 usuarios, 5 números, agentes de IA sin límite y campañas masivas de WhatsApp); Empresa tiene precio a medida. Toda cuenta nueva incluye una implementación obligatoria de pago único: Puesta en marcha (S/ 990 + IGV) o Implementación Pro (S/ 1990 + IGV). No hay permanencia y puedes pagar con tarjeta o Yape, con boleta o factura electrónica.',
    ],
    [
      'Depende de la revisión de Meta y del contenido de la plantilla [VERIFICAR plazos vigentes]. Conviene preparar tus plantillas principales antes de la primera campaña.',
      'Depende de la revisión de Meta y del contenido de la plantilla. Conviene preparar tus plantillas principales antes de la primera campaña.',
    ],
  ],
  'guias/campanas-masivas-whatsapp-api-oficial': [
    [
      'Meta cobra cada mensaje de plantilla de marketing que envías, y la tarifa depende del país del destinatario [VERIFICAR tarifa vigente para Perú en la tabla de precios de Meta]. Ese costo se paga a Meta y es independiente del CRM que uses. Antes de lanzar la campaña, multiplica el número de destinatarios por la tarifa vigente. Puedes estimarlo con la calculadora de costo de WhatsApp.',
      'Meta cobra cada mensaje de plantilla de marketing que envías, y la tarifa depende del país del destinatario: la vigente para Perú está en la tabla de precios de Meta. Ese costo se paga a Meta y es independiente del CRM que uses. Antes de lanzar la campaña, multiplica el número de destinatarios por la tarifa vigente. Puedes estimarlo con la calculadora de costo de WhatsApp.',
    ],
    [
      'Si usas Maya CRM, Meta te cobra sus mensajes aparte y Maya no agrega ningún recargo. Los planes cuestan desde S/ 99 + IGV al mes (Inicia: 1 número de WhatsApp y hasta 2,000 contactos) hasta S/ 549 + IGV en Escala (5 números y hasta 60,000 contactos). Toda cuenta nueva paga una implementación única desde S/ 490 + IGV. Hay otras herramientas con API oficial: compara cuál se ajusta al volumen de tu base.',
      'Si usas Maya CRM, Meta te cobra sus mensajes aparte y Maya no agrega ningún recargo. Las campañas masivas de WhatsApp están en el plan Clínica, a S/ 799 + IGV al mes (5 números y hasta 60,000 contactos), que sirve para cualquier rubro; Recepción IA, a S/ 449 + IGV, no las incluye. Toda cuenta nueva paga una implementación única desde S/ 990 + IGV. Hay otras herramientas con API oficial: compara cuál se ajusta al volumen de tu base.',
    ],
  ],
  'guias/mensajes-fin-de-ano-clientes-whatsapp': [
    [
      'Meta cobra por cada plantilla de marketing entregada, y la tarifa depende del país del número que la recibe. La tarifa vigente para Perú y otros países de Latinoamérica la publica Meta y puede cambiar [VERIFICAR la tarifa actual de marketing para Perú en la documentación de Meta].',
      'Meta cobra por cada plantilla de marketing entregada, y la tarifa depende del país del número que la recibe. La tarifa vigente para Perú y otros países de Latinoamérica la publica Meta y puede cambiar.',
    ],
    [
      'Los planes van desde S/ 99 + IGV al mes (Inicia, con 1 número de WhatsApp, 2 usuarios y 1 agente de IA) hasta Escala, con S/ 549 + IGV al mes, y toda cuenta nueva requiere una implementación de pago único desde S/ 490 + IGV. Como la implementación y la aprobación de plantillas toman tiempo, conviene empezar antes de diciembre. Puedes ver la demo en mayacrm.site/demo o pedir una demo guiada de 30 minutos.',
      'Las campañas masivas de WhatsApp están en el plan Clínica, a S/ 799 + IGV al mes, que sirve para cualquier rubro (Recepción IA, a S/ 449 + IGV, no las incluye), y toda cuenta nueva requiere una implementación de pago único desde S/ 990 + IGV. Como la implementación y la aprobación de plantillas toman tiempo, conviene empezar antes de diciembre. Puedes ver la demo en mayacrm.site/demo o pedir una demo guiada de 30 minutos.',
    ],
    [
      'Por lo general, los saludos y felicitaciones se consideran marketing porque buscan mantener la relación con el cliente. Revisa la categoría que asigna Meta al aprobar la plantilla [VERIFICAR criterio vigente].',
      'Por lo general, los saludos y felicitaciones se consideran marketing porque buscan mantener la relación con el cliente. Revisa la categoría que asigna Meta al aprobar la plantilla.',
    ],
  ],
  'guias/como-elegir-crm-whatsapp': [
    [
      'Inicia, S/ 99 + IGV al mes: 2 usuarios, 1 número de WhatsApp, 2000 contactos, 1 agente de IA, 1 evento activo, 1000 correos de campaña y 500 créditos de IA al mes.',
      'Recepción IA, S/ 449 + IGV al mes: 5 usuarios, 1 número de WhatsApp, 15 000 contactos, 1 agente de IA, eventos activos sin límite, 10 000 correos de campaña y 3000 créditos de IA al mes.',
    ],
    [
      'Crece, S/ 249 + IGV al mes: 5 usuarios, 2 números de WhatsApp, 15 000 contactos, 3 agentes de IA, eventos activos sin límite, 10 000 correos de campaña y 3000 créditos de IA al mes.',
      'Clínica, S/ 799 + IGV al mes, para cualquier rubro: 12 usuarios, 5 números de WhatsApp, 60 000 contactos, agentes de IA sin límite, campañas masivas de WhatsApp, 40 000 correos de campaña y 10 000 créditos de IA al mes.',
    ],
    [
      'Escala, S/ 549 + IGV al mes: 12 usuarios, 5 números de WhatsApp, 60 000 contactos, agentes de IA sin límite, 40 000 correos de campaña y 10 000 créditos de IA al mes.',
      '',
    ],
    [
      'En Maya CRM la implementación es obligatoria en toda cuenta nueva: Puesta en marcha cuesta S/ 490 + IGV y la Implementación Pro, S/ 1490 + IGV, ambas pago único. En el plan mensual, hoy pagas solo la implementación y el plan empieza a cobrarse desde el mes siguiente.',
      'En Maya CRM la implementación es obligatoria en toda cuenta nueva: Puesta en marcha cuesta S/ 990 + IGV y la Implementación Pro, S/ 1990 + IGV, ambas pago único. En el plan mensual, hoy pagas solo la implementación y el plan empieza a cobrarse desde el mes siguiente.',
    ],
    [
      'El plan Inicia incluye 2 usuarios, así que con 4 asesores el punto de partida sería Crece, que incluye 5 usuarios y 2 números de WhatsApp.',
      'Recepción IA incluye 5 usuarios y 1 número de WhatsApp, así que alcanza para 4 asesores. Si usas más de un número o quieres enviar campañas masivas de WhatsApp, el plan es Clínica, que sirve para cualquier rubro.',
    ],
  ],
  'guias/whatsapp-varios-asesores-mismo-numero': [
    [
      'Sí, pero con límites. La app de WhatsApp Business permite vincular un número limitado de dispositivos adicionales al teléfono principal [VERIFICAR: cantidad actual de dispositivos vinculados que permite Meta].',
      'Sí, pero con límites. La app de WhatsApp Business permite vincular un número limitado de dispositivos adicionales al teléfono principal.',
    ],
    [
      'Ten en cuenta que, al pasar un número a la API, normalmente deja de usarse en la app como antes [VERIFICAR: condiciones actuales de Meta para usar el mismo número en la app y en la API]. Lo explicamos en la guía de cómo pasar de WhatsApp Business a la API oficial.',
      'Ten en cuenta que, al pasar un número a la API, puede cambiar cómo lo usas en la app: revisa antes las condiciones de Meta. Lo explicamos en la guía de cómo pasar de WhatsApp Business a la API oficial.',
    ],
    [
      'Toda cuenta nueva paga una implementación obligatoria de pago único: Puesta en marcha a S/ 490 + IGV (US$149) o Implementación Pro a S/ 1490 + IGV (US$449). En pago mensual, hoy pagas solo la implementación y el plan desde el mes siguiente. Si pagas anual, pagas 10 meses y recibes 12; en trimestral, 5 % menos.',
      'Toda cuenta nueva paga una implementación obligatoria de pago único: Puesta en marcha a S/ 990 + IGV (US$299) o Implementación Pro a S/ 1990 + IGV (US$599). En pago mensual, hoy pagas solo la implementación y el plan desde el mes siguiente. Si pagas anual, pagas 10 meses y recibes 12; en trimestral, 5 % menos.',
    ],
    [
      'Inicia: S/ 99 + IGV al mes (US$29), 2 usuarios y 1 número de WhatsApp.',
      'Recepción IA: S/ 449 + IGV al mes (US$139), 5 usuarios y 1 número de WhatsApp.',
    ],
    [
      'Crece: S/ 249 + IGV al mes (US$79), 5 usuarios y 2 números de WhatsApp.',
      'Clínica: S/ 799 + IGV al mes (US$249), 12 usuarios y 5 números de WhatsApp, para cualquier rubro.',
    ],
    [
      'Escala: S/ 549 + IGV al mes (US$169), 12 usuarios y 5 números de WhatsApp.',
      '',
    ],
  ],
  'guias/cuanto-cuesta-crm-whatsapp-peru': [
    [
      'El costo de un CRM con WhatsApp se compone de cuatro partes: la suscripción mensual del CRM, la implementación inicial, el IGV y lo que Meta cobra por los mensajes de la API oficial. En Maya CRM los planes van desde S/ 99 + IGV al mes, con una implementación obligatoria desde S/ 490 + IGV en pago único, y los mensajes de Meta se pagan aparte sin recargo. Para presupuestar bien, suma el primer año completo y no solo la mensualidad.',
      'El costo de un CRM con WhatsApp se compone de cuatro partes: la suscripción mensual del CRM, la implementación inicial, el IGV y lo que Meta cobra por los mensajes de la API oficial. En Maya CRM los planes van desde S/ 449 + IGV al mes, con una implementación obligatoria desde S/ 990 + IGV en pago único, y los mensajes de Meta se pagan aparte sin recargo. Para presupuestar bien, suma el primer año completo y no solo la mensualidad.',
    ],
    [
      'Inicia: S/ 99 + IGV al mes (US$29). 2 usuarios, 1 número de WhatsApp, 2 000 contactos, 1 agente de IA, 1 evento activo, 1 000 emails de campaña y 500 créditos de IA al mes.',
      'Recepción IA: S/ 449 + IGV al mes (US$139). 5 usuarios, 1 número de WhatsApp, 15 000 contactos, 1 agente de IA, eventos ilimitados, 10 000 emails de campaña y 3 000 créditos de IA al mes.',
    ],
    [
      'Crece: S/ 249 + IGV al mes (US$79). 5 usuarios, 2 números de WhatsApp, 15 000 contactos, 3 agentes de IA, eventos ilimitados, 10 000 emails de campaña y 3 000 créditos de IA al mes.',
      'Clínica: S/ 799 + IGV al mes (US$249), para cualquier rubro. 12 usuarios, 5 números de WhatsApp, 60 000 contactos, agentes de IA ilimitados, campañas masivas de WhatsApp, 40 000 emails de campaña y 10 000 créditos de IA al mes.',
    ],
    [
      'Escala: S/ 549 + IGV al mes (US$169). 12 usuarios, 5 números de WhatsApp, 60 000 contactos, agentes de IA ilimitados, eventos ilimitados, 40 000 emails de campaña y 10 000 créditos de IA al mes.',
      '',
    ],
    [
      'Implementación obligatoria en cuenta nueva: Puesta en marcha S/ 490 + IGV (US$149) o Implementación Pro S/ 1490 + IGV (US$449), en pago único.',
      'Implementación obligatoria en cuenta nueva: Puesta en marcha S/ 990 + IGV (US$299) o Implementación Pro S/ 1990 + IGV (US$599), en pago único.',
    ],
    [
      'Plan Inicia mensual con Puesta en marcha: S/ 490 de implementación + 12 meses de S/ 99 = S/ 1 678 + IGV en el primer año.',
      'Plan Recepción IA mensual con Puesta en marcha: S/ 990 de implementación + 12 meses de S/ 449 = S/ 6 378 + IGV en el primer año.',
    ],
    [
      'Plan Inicia anual con Puesta en marcha: S/ 990 (10 meses que cubren 12) + S/ 490 = S/ 1 480 + IGV.',
      'Plan Recepción IA anual con Puesta en marcha: S/ 4 490 (10 meses que cubren 12) + S/ 990 = S/ 5 480 + IGV.',
    ],
    [
      'Plan Crece anual con Puesta en marcha: S/ 2 490 + S/ 490 = S/ 2 980 + IGV. Con Implementación Pro: S/ 2 490 + S/ 1 490 = S/ 3 980 + IGV.',
      'Plan Clínica anual con Puesta en marcha: S/ 7 990 + S/ 990 = S/ 8 980 + IGV. Con Implementación Pro: S/ 7 990 + S/ 1 990 = S/ 9 980 + IGV.',
    ],
    [
      'Sí, toda cuenta nueva incluye una implementación en pago único: Puesta en marcha (S/ 490 + IGV) o Implementación Pro (S/ 1490 + IGV).',
      'Sí, toda cuenta nueva incluye una implementación en pago único: Puesta en marcha (S/ 990 + IGV) o Implementación Pro (S/ 1990 + IGV).',
    ],
  ],
};
