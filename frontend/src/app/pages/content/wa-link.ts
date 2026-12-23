/**
 * Enlace de WhatsApp para pedir demo (HU131). Con contexto, el mensaje dice
 * desde qué página escribe la persona, para que el agente de ventas y el
 * dueño sepan qué contenido trae chats.
 */
export const GENERIC_DEMO_TEXT = 'Hola, quiero ver una demo de Maya CRM';

export function waDemoText(context?: string): string {
  const c = context?.trim();
  return c ? `Hola, vi «${c}» en mayacrm.site y quiero ver una demo de Maya CRM` : GENERIC_DEMO_TEXT;
}

export function waDemoUrl(number: string, context?: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(waDemoText(context))}`;
}
