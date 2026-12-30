/** Tipos y textos que comparten la bandeja y su panel de detalles. */

export type Channel = 'whatsapp' | 'instagram' | 'messenger' | 'email' | 'web';

export interface Conv {
  _id: string;
  /** El agente IA solo lee lo escrito desde esta fecha (HU147). */
  agentContextFrom?: string;
  channel: Channel;
  accountId: string;
  contact: string;
  contactName?: string;
  /** Foto de perfil; solo Messenger e Instagram la publican. */
  contactAvatar?: string;
  chatId?: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  lastMessageDirection: 'in' | 'out';
  unreadCount: number;
  autoReply: boolean;
  /** Vendedor que atiende el chat; solo él puede escribir. */
  takenOverBy?: string | null;
  takenOverByName?: string | null;
  takenOverAt?: string;
  status: 'open' | 'closed';
  customerId?: string;
  escalated?: boolean;
  escalatedAt?: string;
  escalationReason?: string;
  escalationNotifiedTo?: string[];
  /** Campaña de la que vino el chat (anuncio de Meta o campaña de Maya). */
  campaign?: { kind: 'ad' | 'campaign' | 'link'; id: string; name: string; at?: string };
  /** Etiquetas del contacto vinculado; las adjunta el backend al listar. */
  tags?: string[];
  /** Pidió no recibir comunicaciones: fuera de campañas y sin agente IA. */
  doNotContact?: boolean;
  /** Correo: asunto del último mensaje del hilo. */
  emailSubject?: string;
  /** Bloqueado: sus mensajes se descartan y no se le puede escribir. */
  blocked?: boolean;
  /** Mensaje por el que apareció en la búsqueda (HU74). */
  match?: { messageId: string; at: string; snippet: string };
  blockedAt?: string;
  blockedReason?: string;
  /** El bloqueo también quedó aplicado en WhatsApp. */
  blockedOnChannel?: boolean;
}

/** Etapas del embudo, para nombrar las oportunidades del contacto en el chat. */
export const LEAD_STAGE_LABELS: Record<string, string> = {
  new: 'Nuevo', contacted: 'Contactado', qualified: 'Calificado',
  proposal: 'Propuesta', negotiation: 'Negociación', won: 'Ganado', lost: 'Perdido',
};

/** Etapas en las que tiene sentido dar de alta algo desde un chat: las
 *  cerradas (ganado/perdido) no se eligen al crear. */
export const PIPELINE_STAGES = ['new', 'contacted', 'qualified', 'proposal', 'negotiation'] as const;

/** Sugerencias de partida cuando el tenant todavía no tiene etiquetas propias. */
export const SUGGESTED_TAGS = ['Interesado', 'Cotización', 'Reserva', 'VIP', 'Frecuente', 'No interesado'];

export function campaignOrigin(c: NonNullable<Conv['campaign']>): string {
  return (c.kind === 'ad' ? 'Vino del anuncio ' : c.kind === 'link' ? 'Vino del link ' : 'Vino de la campaña ') + c.name;
}

/** Hora si es de hoy; si no, el día: un chat de hace una semana no es "08:02". */
export function listTime(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86_400_000);
  if (days <= 0) return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Ayer';
  if (days < 7) return d.toLocaleDateString('es-PE', { weekday: 'long' });
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: '2-digit' });
}
