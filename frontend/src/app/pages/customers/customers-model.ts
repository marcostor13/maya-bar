import type { OwnerRef } from '../../core/api/contact-care-api.service';

export interface Customer {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  tags: string[];
  notes?: string;
  source: string;
  /** Nombre legible del origen: el formulario o la importación que lo trajo. */
  sourceLabel?: string;
  /** Todos los formularios en los que se ha registrado el contacto. */
  formIds?: string[];
  sourceUrl?: string;
  /** Campos del origen que no encajan en el modelo, conservados tal cual. */
  customFields?: Record<string, unknown>;
  totalReservations: number;
  totalEvents: number;
  lastVisit?: string;
  createdAt: string;
  /** Puntaje del contacto (HU70). */
  score?: number;
  scoreLabel?: 'hot' | 'warm' | 'cold';
  scoreReason?: string;
  /** Usuario que atiende al contacto; ausente = sin asignar. */
  ownerId?: OwnerRef | null;
}

/** Formulario del tenant, solo lo necesario para el filtro y la columna. */
export interface FormMini {
  _id: string;
  name: string;
}

const SOURCE_META: Record<string, { label: string; cls: string }> = {
  reservation: { label: 'Reserva',     cls: 'badge-info'    },
  event:       { label: 'Evento',      cls: 'badge-success' },
  manual:      { label: 'Manual',      cls: 'badge-neutral' },
  form:        { label: 'Formulario',  cls: 'badge-warning' },
  import:      { label: 'Importación', cls: 'badge-neutral' },
  mongodb:     { label: 'MongoDB',     cls: 'badge-neutral' },
  api:         { label: 'API',         cls: 'badge-warning' },
  whatsapp:    { label: 'WhatsApp',    cls: 'badge-success' },
  instagram:   { label: 'Instagram',   cls: 'badge-info'    },
  messenger:   { label: 'Messenger',   cls: 'badge-info'    },
  lead_ads:    { label: 'Lead Ads',    cls: 'badge-brand'   },
  web:         { label: 'Chat web',    cls: 'badge-brand'   },
};

/** Orden de los orígenes en el filtro. */
export const SOURCE_ORDER = ['form', 'reservation', 'event', 'manual', 'import', 'mongodb', 'api', 'whatsapp', 'instagram', 'messenger', 'lead_ads', 'web'];

export const sourceMeta = (source: string) => SOURCE_META[source] ?? SOURCE_META['manual'];

export function formatDate(date?: string) {
  return date ? new Date(date).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

export const initials = (name: string) => name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();

/** Un campo importado puede traer cualquier cosa: array, objeto o primitiva. */
export function displayValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(displayValue).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    try { return JSON.stringify(value); } catch { return ''; }
  }
  return String(value).trim();
}

/** Pares clave/valor de `customFields`, ya listos para pintar. */
export function customEntries(c: Customer): { key: string; value: string }[] {
  return Object.entries(c.customFields ?? {})
    .map(([key, value]) => ({ key, value: displayValue(value) }))
    .filter(entry => entry.value !== '');
}
