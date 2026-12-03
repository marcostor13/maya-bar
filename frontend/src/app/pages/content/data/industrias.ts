import { ContentPage } from '../content.model';
import { FROM_PRICE, PLAN_FACTS, type PlanFact } from '../facts';

const UPDATED = '2026-12-03';
const [INICIA, CRECE, ESCALA] = PLAN_FACTS;
/** "Crece (US$ 79 o S/ 249 al mes, 5 usuarios)", desde el catálogo. */
const plan = (p: PlanFact) => `${p.name} (US$ ${p.usd} o S/ ${p.pen} al mes, ${p.users} usuarios)`;

/** HU81: páginas por industria. Flujo formulario → WhatsApp → IA → campaña. HU95: cuerpo largo. */
export const INDUSTRY_PAGES: ContentPage[] = [
  {
    slug: 'industrias/inmobiliarias',
    kind: 'industria',
    title: 'CRM para inmobiliarias con WhatsApp e IA | Maya CRM',
    description: 'Interesados de portales, ferias y redes en una sola cartera, con asesor asignado, respuesta inmediata por WhatsApp y seguimiento a la vista.',
    h1: 'CRM para inmobiliarias: cada interesado atendido y con su asesor',
    answer: `Un CRM para inmobiliarias junta en una cartera a los interesados de portales, ferias, anuncios y redes, asigna cada uno a un asesor y registra su seguimiento. Maya CRM suma respuesta inmediata por WhatsApp con un agente de IA que conoce tus proyectos y campañas por proyecto o zona, desde ${FROM_PRICE} al mes por equipo.`,
    updated: UPDATED,
    sections: [
      {
        h2: 'El flujo de una inmobiliaria en Maya CRM',
        steps: [
          'Captación: el formulario de cada proyecto en tu web y en tus anuncios, y la página de la feria o del lanzamiento con registro.',
          'Respuesta: el interesado recibe un WhatsApp automático y el agente de IA responde precios, metrajes y ubicación con tus fichas de proyecto.',
          'Asignación: la oportunidad pasa al asesor que corresponde y queda con recordatorios de seguimiento.',
          'Reactivación: campañas por proyecto, zona o presupuesto a quienes no compraron todavía.',
        ],
      },
      {
        h2: '¿Cómo hacer seguimiento a interesados en un inmueble por WhatsApp?',
        paragraphs: [
          'Se hace con una oportunidad por interesado, una etapa del embudo que diga en qué punto está y una tarea con fecha para el siguiente contacto. Así el seguimiento no depende de la memoria del asesor.',
          'En Maya CRM cada oportunidad muestra la conversación de WhatsApp, el asesor responsable y su próxima tarea. Cuando la tarea vence, el asesor recibe el aviso. Si el interesado no responde, una automatización (planes Crece y Escala) puede escribirle de nuevo a los días y crear una tarea de llamada; la secuencia se detiene sola en cuanto el interesado contesta.',
          'Fuera de la ventana de 24 horas que abre cada mensaje del cliente, WhatsApp solo permite escribir con plantillas aprobadas por Meta. Conviene tener listas dos o tres plantillas de seguimiento antes de lanzar un proyecto.',
        ],
      },
      {
        h2: 'Etapas del embudo sugeridas para una inmobiliaria',
        table: {
          head: ['Etapa', 'Qué significa', 'Siguiente paso'],
          rows: [
            ['Nuevo', 'Llegó por formulario, portal, anuncio o feria', 'Responder en minutos y confirmar el proyecto de interés'],
            ['Contactado', 'Ya conversó con el asesor o con el agente de IA', 'Precisar presupuesto, zona y forma de pago'],
            ['Calificado', 'Tiene presupuesto y plazo compatibles', 'Agendar la visita al proyecto o al departamento piloto'],
            ['Visita', 'Conoció el inmueble', 'Enviar la cotización y resolver objeciones'],
            ['Negociación', 'Pidió condiciones o está por separar', 'Tarea con fecha y aviso al jefe de ventas'],
            ['Ganado o perdido', 'Firmó o descartó', 'Registrar el motivo de pérdida para la próxima campaña'],
          ],
        },
        paragraphs: [
          'Las etapas de fábrica son Nuevo, Contactado, Calificado, Propuesta, Negociación, Ganado y Perdido. Cada empresa puede renombrarlas, ordenarlas y añadir las suyas, como "Visita". Ganado y Perdido siempre existen porque alimentan los indicadores, y al perder una oportunidad se puede guardar el motivo. Las cotizaciones se arman desde la oportunidad y se envían como enlace o PDF.',
        ],
      },
      {
        h2: '¿Qué responde el agente de IA y cuándo pasa la conversación a un asesor?',
        paragraphs: [
          'El agente responde lo que está en tus fichas de proyecto y pasa la conversación a una persona cuando el interesado quiere visitar, negociar o pide hablar con alguien.',
          'Le subes en PDF las fichas, listas de precios y preguntas frecuentes de cada proyecto, y responde con esa información a cualquier hora: metrajes, dormitorios, ubicación, avance de obra y formas de pago. En las instrucciones de derivación defines en qué casos pasa la conversación a un asesor, al que se avisa por WhatsApp; el asesor también puede intervenir cuando quiera desde la bandeja.',
          'Si conectas el calendario de Google o de Outlook de la empresa, el agente consulta los horarios libres y agenda la visita con el nombre del cliente en el evento.',
        ],
      },
      {
        h2: 'Plantillas de WhatsApp útiles para una inmobiliaria',
        items: [
          'Seguimiento tras la consulta (categoría marketing): "Hola [nombre], ¿pudiste revisar la información de [proyecto]? Esta semana hay visitas guiadas; si quieres, te reservo un horario."',
          'Confirmación de visita (categoría utilidad): "Hola [nombre], tu visita a [proyecto] quedó para el [fecha] a las [hora]. Responde este mensaje si necesitas cambiarla."',
          'Nuevo lanzamiento (categoría marketing): "Hola [nombre], lanzamos [proyecto] en [zona], dentro del rango que buscabas. ¿Te envío la ficha?"',
          'Meta revisa cada plantilla antes de aprobarla y cobra por mensaje entregado según su categoría. Las de utilidad son para información de una operación en curso, no para promociones.',
        ],
      },
      {
        h2: 'Lo que más usan las inmobiliarias',
        items: [
          'Etiquetas por proyecto, zona, presupuesto y etapa del interesado.',
          'Reparto, derivación y reasignación de oportunidades entre asesores (Crece y Escala).',
          'Eventos para lanzamientos y visitas guiadas, con registro y check-in.',
          'Varias sedes en una cuenta y roles a medida por módulo y acción (Escala).',
        ],
      },
      {
        h2: '¿Qué medir en el equipo comercial de una inmobiliaria?',
        items: [
          'Contactos nuevos por origen: portal, anuncio, formulario o feria.',
          'Oportunidades ganadas y perdidas por periodo y por asesor, con el motivo de cada pérdida.',
          'Plazo de respuesta: con el reparto automático (Crece y Escala) fijas cuántos minutos tiene el asesor para atender una oportunidad y, si no lo hace, pasa al siguiente o a la bolsa común.',
          'Respuesta a cada campaña de lanzamiento o de reactivación.',
          'Conversiones de anuncios: si el interesado llegó por un anuncio de clic a WhatsApp, Maya puede reportar a Meta cuando la oportunidad se califica o se gana, para que la campaña aprenda de las ventas y no solo de los mensajes.',
        ],
      },
      {
        h2: 'Errores comunes al vender inmuebles por WhatsApp',
        items: [
          'Que cada asesor atienda desde su celular personal: cuando se va, se lleva la cartera y las conversaciones.',
          'Responder al día siguiente a quien escribió desde un anuncio, cuando ya habló con otra inmobiliaria.',
          'Enviar la misma promoción a toda la base sin separar por proyecto, zona o presupuesto.',
          'No registrar por qué se perdió una venta, y repetir el mismo error en el siguiente proyecto.',
          'Volver a escribir a quien pidió no recibir mensajes. Maya mantiene una lista de no contactar que excluye esos números de las campañas.',
        ],
      },
      {
        h2: '¿Qué plan de Maya CRM conviene a una inmobiliaria?',
        paragraphs: [
          `Depende del tamaño del equipo. ${plan(INICIA)} sirve para un corredor o una oficina pequeña: incluye ${INICIA.whatsappNumbers} número de WhatsApp y ${INICIA.aiAgents} agente de IA, sin campañas masivas de WhatsApp. ${plan(CRECE)} añade reparto automático, automatizaciones, eventos ${CRECE.events} y campañas de WhatsApp, que es lo que usa el flujo completo de esta página. ${plan(ESCALA)} suma varias sedes, roles a medida y promotores con enlace de referido para ferias y lanzamientos.`,
        ],
      },
    ],
    faqs: [
      { q: '¿Puedo asignar cada interesado a un asesor?', a: 'Sí. Cada oportunidad tiene un asesor responsable, que recibe el aviso de asignación y sus recordatorios. El reparto automático entre asesores está en Crece y Escala.' },
      { q: '¿El agente de IA puede responder sobre mis proyectos?', a: 'Sí. Le subes las fichas de tus proyectos en PDF y responde con esa información; el asesor puede intervenir en cualquier momento.' },
      { q: '¿Sirve para ferias inmobiliarias?', a: 'Sí. Creas un evento con página y registro, y cada visitante queda como contacto con la feria como origen.' },
    ],
    related: ['formularios', 'agentes-ia-whatsapp', 'eventos', 'crm-whatsapp', 'guias/responder-leads-rapido'],
  },
  {
    slug: 'industrias/academias',
    kind: 'industria',
    title: 'CRM para academias y centros educativos con WhatsApp | Maya CRM',
    description: 'Formularios de admisión, respuestas automáticas sobre requisitos y fechas, y campañas por convocatoria para academias, institutos y escuelas.',
    h1: 'CRM para academias y educación: admisiones que no se enfrían',
    answer: 'Un CRM para academias ordena las consultas de admisión, responde rápido requisitos, fechas y costos, y avisa a cada interesado cuando abre la siguiente convocatoria. Maya CRM lo hace con formularios de admisión, un agente de IA en WhatsApp que conoce tu oferta, eventos para charlas informativas y campañas por programa.',
    updated: UPDATED,
    sections: [
      {
        h2: 'El flujo de admisión en Maya CRM',
        steps: [
          'El postulante llena el formulario de admisión o se registra a la charla informativa.',
          'Recibe un WhatsApp con la información del programa y el agente de IA responde sus dudas a cualquier hora.',
          'El asesor de admisión hace el seguimiento con recordatorios.',
          'Quien no se matriculó recibe la campaña de la siguiente convocatoria.',
        ],
      },
      {
        h2: '¿Cómo atender consultas de matrícula fuera de horario?',
        paragraphs: [
          'Con un agente de IA conectado al WhatsApp de admisiones que responde con tus documentos a cualquier hora y deja la consulta registrada para el asesor.',
          'Le subes el brochure, la malla curricular, los requisitos, el calendario y los costos de cada programa. El agente responde con esa información y, cuando la pregunta sale de lo que sabe o el postulante quiere matricularse, deriva la conversación al equipo según las instrucciones que le des. A la mañana siguiente, el asesor ve en la bandeja quién escribió, qué preguntó y qué se le respondió.',
          'Si las entrevistas o visitas se agendan en el calendario de Google o de Outlook de la academia, el agente consulta los horarios libres y reserva el espacio con el nombre del postulante.',
        ],
      },
      {
        h2: '¿Cómo lograr que más inscritos asistan a la charla informativa?',
        paragraphs: [
          'Con registro previo, un recordatorio automático antes de la charla y un seguimiento distinto para quienes asistieron y para quienes no llegaron.',
          'Cada charla, clase de prueba u open day es un evento con página, formulario de registro, cupos y ticket con código. Una automatización (Crece y Escala) envía un WhatsApp y un correo 24 horas antes del evento; la plantilla "Recordatorio de evento 24 h antes" viene lista para copiar. El día de la charla, el check-in escanea el código del ticket y marca quién asistió.',
          'Con esa marca en la lista de inscritos, el asesor llama primero a quienes asistieron y envía la fecha de la siguiente charla a quienes no llegaron.',
        ],
      },
      {
        h2: 'Etapas del embudo de admisión',
        table: {
          head: ['Etapa', 'Qué significa', 'Siguiente paso'],
          rows: [
            ['Nuevo', 'Llenó el formulario o escribió por WhatsApp', 'Responder y confirmar programa y modalidad'],
            ['Contactado', 'Recibió la información', 'Invitarlo a la charla o a una clase de prueba'],
            ['Calificado', 'Cumple requisitos y la fecha de inicio le sirve', 'Entrevista o evaluación de admisión'],
            ['Propuesta', 'Recibió costos, becas o plan de pagos', 'Seguimiento con una tarea con fecha'],
            ['Matriculado', 'Pagó la matrícula', 'Mensaje de bienvenida'],
            ['Perdido', 'Eligió otra opción o lo postergó', 'Guardar el motivo y avisarle de la próxima convocatoria'],
          ],
        },
        paragraphs: [
          'Las etapas de fábrica se pueden renombrar y ordenar; por ejemplo, "Ganado" como "Matriculado". Maya CRM no es un sistema académico: no lleva notas, asistencia a clases ni pensiones. Cubre la captación y la admisión.',
        ],
      },
      {
        h2: 'Plantillas de WhatsApp para admisiones',
        items: [
          'Confirmación de inscripción a la charla (categoría utilidad): "Hola [nombre], tu inscripción a la charla de [programa] del [fecha] está confirmada. Tu código de entrada está en el enlace."',
          'Seguimiento tras la charla (categoría marketing): "Hola [nombre], gracias por venir. Las matrículas para [programa] cierran el [fecha]. ¿Te ayudo con los requisitos?"',
          'Nueva convocatoria (categoría marketing): "Hola [nombre], abrimos inscripciones para [programa] con inicio en [mes]. ¿Quieres recibir el detalle?"',
          'Meta aprueba cada plantilla y cobra por mensaje entregado según su categoría. Un mensaje promocional no debe enviarse como utilidad: Meta puede cambiarle la categoría.',
        ],
      },
      {
        h2: 'Funciones clave para educación',
        items: [
          'Etiquetas por programa, sede, modalidad y convocatoria.',
          'Eventos con página y registro para charlas, clases de prueba y ferias.',
          'Campañas de WhatsApp y email por programa (WhatsApp desde el plan Crece).',
          'Varias sedes en una cuenta con datos separados (Escala).',
        ],
      },
      {
        h2: '¿Qué medir en el área de admisiones?',
        items: [
          'Registros por formulario y por evento, y cuántos inscritos hicieron check-in.',
          'Contactos nuevos por origen: anuncio, web, WhatsApp o feria.',
          'Matrículas ganadas y perdidas por asesor y por periodo, con el motivo de cada pérdida.',
          'Respuesta a cada campaña de convocatoria por WhatsApp y por email.',
        ],
      },
      {
        h2: 'Errores comunes en la temporada de admisión',
        items: [
          'Contestar requisitos y costos a mano, uno por uno, cuando las consultas se multiplican.',
          'Avisar la nueva convocatoria solo en redes y no a quienes ya preguntaron por el programa.',
          'Mezclar en una misma lista a postulantes de programas, sedes o modalidades distintas.',
          'Perder las conversaciones cuando un asesor cambia de número o deja la academia.',
        ],
      },
      {
        h2: '¿Qué plan de Maya CRM conviene a una academia?',
        paragraphs: [
          `${plan(INICIA)} cubre a una academia pequeña que atiende por un número, con eventos (${INICIA.events}) y sin campañas masivas de WhatsApp. ${plan(CRECE)} añade eventos ${CRECE.events}, automatizaciones, reparto de interesados y campañas de WhatsApp por convocatoria. ${plan(ESCALA)} es para institutos con varias sedes que necesitan datos separados por sede y roles a medida.`,
        ],
      },
    ],
    faqs: [
      { q: '¿El agente de IA puede responder requisitos y fechas?', a: 'Sí, con los documentos que le subas: brochure, malla curricular, requisitos y calendario.' },
      { q: '¿Puedo avisar a los interesados de la próxima convocatoria?', a: 'Sí. Segmentas por etiqueta o lista y envías una campaña de WhatsApp o email.' },
      { q: '¿Sirve para charlas informativas?', a: 'Sí. Cada charla tiene su página con registro, ticket y control de cupos.' },
    ],
    related: ['agentes-ia-whatsapp', 'eventos', 'campanas-whatsapp', 'formularios', 'guias/agente-ia-whatsapp-ventas'],
  },
  {
    slug: 'industrias/clinicas',
    kind: 'industria',
    title: 'CRM para clínicas y consultorios con WhatsApp e IA | Maya CRM',
    description: 'Consultas por WhatsApp atendidas al instante, base de pacientes segmentada y recordatorios y campañas masivas para clínicas y consultorios.',
    h1: 'CRM para clínicas y consultorios: cada consulta por WhatsApp atendida',
    answer: 'Un CRM para clínicas reúne en una bandeja compartida las consultas que llegan por WhatsApp, Instagram y la web, y las responde al instante con un agente de IA que conoce tus servicios y horarios. Maya CRM guarda a cada paciente como contacto y permite enviar recordatorios y campañas por especialidad.',
    updated: UPDATED,
    sections: [
      {
        h2: 'Cómo trabaja una clínica con Maya CRM',
        steps: [
          'El paciente escribe por WhatsApp, Instagram o Messenger, o llena el formulario de la web.',
          'El agente de IA responde servicios, horarios, ubicación y requisitos; la recepción toma la conversación cuando hace falta.',
          'El contacto queda etiquetado por especialidad e interés.',
          'Se envían recordatorios y campañas por especialidad o temporada.',
        ],
      },
      {
        h2: '¿Cómo atender las consultas de pacientes fuera de horario?',
        paragraphs: [
          'Con un agente de IA que responde por WhatsApp con la información de la clínica y pasa a recepción lo que necesita a una persona.',
          'Le subes en PDF los servicios, especialidades, horarios, tarifas que quieras informar, ubicación y requisitos de cada examen. En sus instrucciones defines lo que no debe responder, como diagnósticos, interpretación de resultados o urgencias, y a quién deriva esas conversaciones.',
          'Si conectas el calendario de Google o de Outlook de la clínica, el agente consulta los horarios libres y agenda la cita con el nombre del paciente y el motivo, y puede crear el enlace de Meet o Teams para una teleconsulta. La cita queda registrada para que recepción vea lo que agendó el agente.',
        ],
      },
      {
        h2: '¿Cómo reducir las inasistencias a citas?',
        paragraphs: [
          'Lo que más ayuda es confirmar la cita al agendarla y recordarla la víspera por el mismo WhatsApp en el que el paciente pidió la hora, para que pueda responder ahí si no va a llegar.',
          'Hoy Maya CRM no envía por sí solo un recordatorio por cada cita: la agenda vive en tu calendario de Google o de Outlook. El recordatorio se envía desde la conversación del paciente o con una campaña de WhatsApp (desde el plan Crece) a la etiqueta de las citas del día siguiente. Fuera de la ventana de 24 horas hace falta una plantilla aprobada por Meta.',
          'Las respuestas del paciente ("no podré ir", "¿puedo cambiar la hora?") llegan a la bandeja compartida y recepción reprograma en el momento.',
        ],
      },
      {
        h2: 'Etapas sugeridas para pacientes nuevos',
        table: {
          head: ['Etapa', 'Qué significa', 'Siguiente paso'],
          rows: [
            ['Nuevo', 'Escribió o llenó el formulario', 'Responder servicios, horarios y requisitos'],
            ['Contactado', 'Recibió la información', 'Ofrecer un horario de cita'],
            ['Cita agendada', 'Tiene fecha y hora', 'Confirmación y recordatorio la víspera'],
            ['Atendido', 'Asistió a la consulta', 'Indicaciones y aviso del próximo control'],
            ['Perdido', 'No agendó o no asistió', 'Guardar el motivo y volver a ofrecer horario'],
          ],
        },
        paragraphs: [
          'Las etapas del embudo se renombran y se añaden por empresa; Ganado y Perdido siempre existen. Para una clínica, "Ganado" puede llamarse "Atendido".',
        ],
      },
      {
        h2: 'Plantillas de WhatsApp para una clínica',
        items: [
          'Recordatorio de cita (categoría utilidad): "Hola [nombre], te recordamos tu cita de [especialidad] mañana a las [hora] en [sede]. Responde 1 para confirmar o 2 para reprogramar."',
          'Resultados listos (categoría utilidad): "Hola [nombre], tus resultados ya están disponibles. Puedes recogerlos en [sede] de [horario]."',
          'Campaña de temporada (categoría marketing): "Hola [nombre], este mes tenemos jornada de [especialidad] en [sede]. ¿Quieres que te reservemos un horario?"',
          'Meta aprueba cada plantilla y cobra por mensaje entregado según su categoría; las promociones van siempre como marketing.',
        ],
      },
      {
        h2: 'Cuidado de los datos',
        paragraphs: [
          'Los permisos se definen por módulo y acción, de modo que cada persona entra solo a los módulos que necesita (los roles a medida están en el plan Escala). Los datos se pueden exportar y la política de privacidad se rige por la Ley N.° 29733 de Protección de Datos Personales del Perú.',
          'Maya CRM no es un sistema de historia clínica: no guardes en él diagnósticos ni resultados. Úsalo para la atención comercial y administrativa: consultas, citas, recordatorios y campañas. Quien pide no recibir mensajes pasa a la lista de no contactar y queda fuera de las campañas.',
        ],
      },
      {
        h2: '¿Qué medir en la atención de una clínica?',
        items: [
          'Contactos nuevos por canal y por origen: WhatsApp, Instagram, Messenger, web o anuncio.',
          'Conversaciones atendidas por cada persona de recepción.',
          'Citas que agendó el agente de IA y conversaciones que derivó a recepción.',
          'Respuesta a cada campaña por especialidad o temporada.',
        ],
      },
      {
        h2: 'Errores comunes al atender pacientes por WhatsApp',
        items: [
          'Atender desde el celular de una sola recepcionista: si falta, nadie ve los mensajes.',
          'Dejar que el agente de IA improvise sobre síntomas o tratamientos en lugar de derivar.',
          'Enviar la misma campaña a todos los pacientes sin separar por especialidad.',
          'Usar una plantilla de utilidad para una promoción.',
        ],
      },
      {
        h2: '¿Qué plan de Maya CRM conviene a una clínica?',
        paragraphs: [
          `Un consultorio con una recepcionista puede empezar con ${plan(INICIA)}: ${INICIA.whatsappNumbers} número de WhatsApp y ${INICIA.aiAgents} agente de IA, sin campañas masivas de WhatsApp. ${plan(CRECE)} añade campañas de WhatsApp para recordatorios y temporadas, ${CRECE.aiAgents} agentes de IA y automatizaciones. ${plan(ESCALA)} es para clínicas con varias sedes, roles a medida y bitácora de actividad.`,
        ],
      },
    ],
    faqs: [
      { q: '¿El agente de IA puede dar diagnósticos?', a: 'No debe hacerlo: se configura con instrucciones para informar servicios, horarios y requisitos, y derivar a una persona lo demás.' },
      { q: '¿Puedo enviar recordatorios masivos?', a: 'Sí, con campañas de WhatsApp (desde el plan Crece) o de email a una lista o etiqueta.' },
      { q: '¿Varias recepcionistas pueden atender el mismo WhatsApp?', a: 'Sí. La bandeja es compartida y cada conversación se asigna a quien la atiende.' },
    ],
    related: ['bandeja-unificada', 'agentes-ia-whatsapp', 'campanas-whatsapp', 'crm-whatsapp', 'guias/agente-ia-whatsapp-ventas'],
  },
  {
    slug: 'industrias/eventos',
    kind: 'industria',
    title: 'CRM para productoras de eventos con registro y WhatsApp',
    description: 'Landing por evento, registro con ticket, promotores con enlace de referido, check-in y campañas al público que ya asistió.',
    h1: 'Para productoras de eventos: registro, promotores y público que vuelve',
    answer: 'Un CRM para productoras de eventos publica cada evento con registro y ticket, mide qué promotor trajo a cada asistente y vuelve a venderle al público anterior. Maya CRM da una página por evento, ticket con código único, check-in, enlaces de referido por promotor (plan Escala) y campañas por WhatsApp o email.',
    updated: UPDATED,
    sections: [
      {
        h2: 'Del anuncio al siguiente evento',
        steps: [
          'Publicas la página del evento con su imagen, fecha y cupos; el enlace muestra su propia vista previa en WhatsApp.',
          'Cada promotor comparte su enlace de referido y ve sus registros en su panel.',
          'Los inscritos reciben su ticket con código único; el día del evento se hace el check-in.',
          'Después del evento, una campaña a los asistentes anuncia el siguiente.',
        ],
      },
      {
        h2: '¿Cómo vender entradas por WhatsApp sin perder el control de los cupos?',
        paragraphs: [
          'Enviando a cada interesado el enlace de la página del evento, donde se registra, elige su tipo de entrada y recibe su ticket, en lugar de anotar reservas a mano en el chat.',
          'Cada evento puede tener varios tipos de entrada, cada uno con su precio, su cupo y su fecha de corte, y las entradas pueden ser gratuitas o de pago en línea. Mientras un pago está pendiente, el cupo queda reservado por un tiempo y, si no se completa, se libera.',
          'El agente de IA responde por WhatsApp las preguntas de siempre (hora, lugar, edad mínima, qué incluye cada entrada) con la información que le subas, y comparte el enlace de registro.',
        ],
      },
      {
        h2: '¿Cómo saber qué promotor vende más entradas?',
        paragraphs: [
          'Dándole a cada promotor su propio enlace de referido: cada inscripción que entra por ese enlace queda atribuida a él.',
          'Los promotores (plan Escala) tienen un panel propio con sus inscritos y sus métricas por día, semana y mes, pueden escribirles y hacer el check-in de sus asistentes, y solo ven sus propios datos. La productora deja de cruzar listas de Excel para pagar comisiones.',
        ],
      },
      {
        h2: 'Mensajes automáticos alrededor de un evento',
        table: {
          head: ['Cuándo', 'Qué pasa'],
          rows: [
            ['Al registrarse', 'El inscrito recibe su ticket con código único'],
            ['24 horas antes', 'Una automatización (Crece y Escala) envía el recordatorio por WhatsApp y correo; la plantilla viene lista para copiar'],
            ['El día del evento', 'El equipo hace el check-in escaneando el código del ticket'],
            ['Después', 'Campaña al público que asistió con la fecha del próximo evento'],
          ],
        },
      },
      {
        h2: 'Plantillas de WhatsApp para eventos',
        items: [
          'Recordatorio (categoría utilidad): "Hola [nombre], mañana es [evento] en [lugar]. Las puertas abren a las [hora]; lleva tu código de entrada."',
          'Cambio de último momento (categoría utilidad): "Hola [nombre], [evento] cambia de horario: empezamos a las [hora]. Tu entrada sigue siendo válida."',
          'Próximo evento (categoría marketing): "Hola [nombre], gracias por venir a [evento]. Ya está a la venta [próximo evento]; los asistentes tienen preventa hasta el [fecha]."',
          'Meta aprueba cada plantilla y cobra por mensaje entregado según su categoría.',
        ],
      },
      {
        h2: 'Funciones clave',
        items: [
          'Eventos ilimitados con página pública, registro y check-in (Crece y Escala).',
          'Promotores con enlace de referido, panel propio y datos aislados (Escala).',
          'Dominio propio para la página del evento.',
          'Campañas de WhatsApp y email a quienes ya asistieron.',
        ],
      },
      {
        h2: '¿Qué medir en cada evento?',
        items: [
          'Inscritos por evento, por tipo de entrada y por promotor.',
          'Asistentes con check-in frente a inscritos, para saber cuántos no llegaron.',
          'Pagos completados, pendientes y vencidos de las entradas de pago.',
          'Respuesta a la campaña del próximo evento entre quienes ya asistieron.',
        ],
      },
      {
        h2: 'Errores comunes al vender eventos por WhatsApp',
        items: [
          'Tomar reservas en el chat sin registro: el cupo real se conoce recién en la puerta.',
          'Llevar las ventas de cada promotor en hojas de cálculo que nadie concilia.',
          'No guardar la base de asistentes y empezar de cero en cada evento.',
          'Enviar promociones a quien pidió no recibir mensajes: la lista de no contactar los excluye de las campañas.',
        ],
      },
      {
        h2: '¿Qué plan de Maya CRM conviene a una productora?',
        paragraphs: [
          `${plan(INICIA)} incluye eventos (${INICIA.events}), sin campañas masivas de WhatsApp. ${plan(CRECE)} tiene eventos ${CRECE.events}, automatizaciones para los recordatorios y campañas de WhatsApp al público anterior. ${plan(ESCALA)} suma los promotores con enlace de referido y panel propio, que es lo que necesita una productora que vende a través de una red de promotores.`,
        ],
      },
    ],
    faqs: [
      { q: '¿Puedo saber cuántos registros trajo cada promotor?', a: 'Sí. Cada promotor tiene su enlace de referido y sus métricas por día, semana y mes.' },
      { q: '¿Cada asistente queda como contacto?', a: 'Sí, con el evento como origen, para volver a escribirle.' },
      { q: '¿Puedo usar mi propio dominio para la página del evento?', a: 'Sí. La página del evento se puede publicar en un dominio propio.' },
    ],
    related: ['eventos', 'campanas-whatsapp', 'formularios', 'crm-whatsapp', 'guias/plantillas-whatsapp-aprobadas'],
  },
];
