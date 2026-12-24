import {
  build,
  esc,
  money,
  type EmailContent,
} from '../billing/emails/billing-email.templates';
import type { ComplaintSheet } from './complaint.schema';

/** «000000001-2026», como en el Anexo I. */
export const sheetCode = (s: Pick<ComplaintSheet, 'number' | 'year'>) =>
  `${String(s.number).padStart(9, '0')}-${s.year}`;

const dateTime = (d: Date) =>
  d.toLocaleString('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Lima',
  });

const multiline = (v: string) => esc(v).replace(/\r?\n/g, '<br>');
const label = (t: ComplaintSheet['type']) =>
  t === 'queja' ? 'Queja' : 'Reclamo';

const LEGAL =
  'La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI. El proveedor debe dar respuesta en un plazo no mayor a quince (15) días hábiles, improrrogables.';

function rows(s: ComplaintSheet): [string, string][] {
  const g = s.consumer.guardian;
  const p = s.provider;
  return [
    ['Hoja de Reclamación', `N.º ${sheetCode(s)}`],
    ['Fecha y hora', dateTime(s.createdAt)],
    ['Proveedor', p.ruc ? `${p.legalName} · RUC ${p.ruc}` : p.legalName],
    ['Domicilio del proveedor', p.address],
    ['Código de identificación', p.code],
    ['Tipo', label(s.type)],
    ['Consumidor', s.consumer.name],
    ['Documento', `${s.consumer.docType} ${s.consumer.docNumber}`],
    ['Domicilio', s.consumer.address],
    ['Correo', s.consumer.email],
    ...(s.consumer.phone
      ? ([['Teléfono', s.consumer.phone]] as [string, string][])
      : []),
    ...(g
      ? ([
          [
            'Padre, madre o representante',
            `${g.name} · ${g.address} · ${g.phone} · ${g.email}`,
          ],
        ] as [string, string][])
      : []),
    [s.good.type === 'producto' ? 'Producto' : 'Servicio', s.good.description],
    ...(s.good.amount != null
      ? ([
          ['Monto reclamado', money(s.good.amount, s.good.currency ?? 'PEN')],
        ] as [string, string][])
      : []),
  ];
}

const content = (s: ComplaintSheet) => [
  `<strong>Detalle:</strong><br>${multiline(s.detail)}`,
  ...(s.request ? [`<strong>Pedido:</strong><br>${multiline(s.request)}`] : []),
];

/** Copia de la hoja para el consumidor (art. 4-B: envío automático). */
export const complaintCopy = (s: ComplaintSheet): EmailContent =>
  build(`Tu Hoja de Reclamación N.º ${sheetCode(s)}`, {
    title: `Recibimos tu ${label(s.type).toLowerCase()}`,
    body: [
      `Hola, ${esc(s.consumer.name)}. Esta es la copia de tu Hoja de Reclamación. Te responderemos a este correo en un máximo de 15 días hábiles.`,
      ...content(s),
    ],
    rows: rows(s),
    footer: LEGAL,
  });

/** Aviso interno para quien atiende el libro. */
export const complaintNotice = (
  s: ComplaintSheet,
  panelUrl: string,
): EmailContent =>
  build(`${label(s.type)} N.º ${sheetCode(s)} en el Libro de Reclamaciones`, {
    title: `Nuevo registro: ${label(s.type).toLowerCase()}`,
    body: [
      `Hay que responder por escrito antes del <strong>${esc(dateTime(s.dueAt))}</strong>.`,
      ...content(s),
    ],
    rows: rows(s),
    cta: { label: 'Responder', url: panelUrl },
  });

/** Respuesta escrita al consumidor. */
export const complaintAnswer = (
  s: ComplaintSheet,
  response: string,
): EmailContent =>
  build(`Respuesta a tu Hoja de Reclamación N.º ${sheetCode(s)}`, {
    title: `Respuesta a tu ${label(s.type).toLowerCase()}`,
    body: [
      `Hola, ${esc(s.consumer.name)}. Esta es nuestra respuesta:`,
      multiline(response),
      ...content(s),
    ],
    rows: rows(s).slice(0, 6),
    footer: LEGAL,
  });
