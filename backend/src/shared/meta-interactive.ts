/**
 * Mensajes interactivos de Instagram y Messenger (HU120): respuestas rápidas,
 * tarjeta de producto y perfil de la cuenta (preguntas frecuentes, saludo y
 * menú). Los dos canales comparten el formato de la Send API.
 */

/** Meta admite hasta 13 respuestas rápidas de 20 caracteres. */
export const MAX_QUICK_REPLIES = 13;
const QUICK_TITLE_MAX = 20;

/** Tarjeta de producto (plantilla genérica). */
export interface ProductCard {
  title: string;
  subtitle?: string;
  url?: string;
}

/** Opción del menú persistente de Messenger. */
export interface MenuItem {
  title: string;
  type: 'url' | 'message';
  /** URL o texto que llega al agente al tocarla. */
  value: string;
}

export interface MessengerProfileConfig {
  greeting?: string;
  getStarted?: boolean;
  menu?: MenuItem[];
}

const cut = (s: string, max: number) =>
  s.length <= max ? s : `${s.slice(0, max - 1)}…`;

/** Texto con respuestas rápidas; el `payload` lleva la opción completa. */
export function quickRepliesMessage(body: string, options: string[]) {
  return {
    text: body,
    quick_replies: options.slice(0, MAX_QUICK_REPLIES).map((o) => ({
      content_type: 'text',
      title: cut(o, QUICK_TITLE_MAX),
      payload: o.slice(0, 1000),
    })),
  };
}

/** Tarjeta con imagen, título, precio y botón al producto. */
export function productCardMessage(card: ProductCard, imageUrl?: string) {
  return {
    attachment: {
      type: 'template',
      payload: {
        template_type: 'generic',
        elements: [
          {
            title: cut(card.title, 80),
            ...(card.subtitle ? { subtitle: cut(card.subtitle, 80) } : {}),
            ...(imageUrl ? { image_url: imageUrl } : {}),
            ...(card.url
              ? {
                  default_action: { type: 'web_url', url: card.url },
                  buttons: [
                    { type: 'web_url', url: card.url, title: 'Ver producto' },
                  ],
                }
              : {}),
          },
        ],
      },
    },
  };
}

/** Preguntas frecuentes de Instagram (ice breakers). */
export function iceBreakersPayload(questions: string[]) {
  return {
    platform: 'instagram',
    ice_breakers: [
      {
        locale: 'default',
        call_to_actions: questions.map((q) => ({ question: q, payload: q })),
      },
    ],
  };
}

/** Saludo, "Empezar" y menú de Messenger. Lo vacío se borra aparte. */
export function messengerProfilePayload(cfg: MessengerProfileConfig) {
  const menu = cfg.menu ?? [];
  // Meta exige "Empezar" para mostrar el menú persistente.
  const getStarted = cfg.getStarted || menu.length > 0;
  return {
    ...(cfg.greeting?.trim()
      ? { greeting: [{ locale: 'default', text: cfg.greeting.trim() }] }
      : {}),
    ...(getStarted ? { get_started: { payload: 'Empezar' } } : {}),
    ...(menu.length
      ? {
          persistent_menu: [
            {
              locale: 'default',
              composer_input_disabled: false,
              call_to_actions: menu.map((m) =>
                m.type === 'url'
                  ? { type: 'web_url', title: m.title, url: m.value }
                  : { type: 'postback', title: m.title, payload: m.value },
              ),
            },
          ],
        }
      : {}),
  };
}

/** Campos del perfil que hay que borrar en Meta porque quedaron vacíos. */
export function messengerProfileToDelete(cfg: MessengerProfileConfig) {
  const fields: string[] = [];
  if (!cfg.greeting?.trim()) fields.push('greeting');
  if (!cfg.menu?.length) fields.push('persistent_menu');
  if (!cfg.getStarted && !cfg.menu?.length) fields.push('get_started');
  return fields;
}
