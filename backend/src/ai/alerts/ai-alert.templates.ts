import type { AiFailureKind } from './ai-failure';

const PROVIDERS: Record<string, string> = {
  claude: 'Claude',
  openai: 'OpenAI',
  deepseek: 'DeepSeek',
  gemini: 'Gemini',
};

/** Dónde se paga y se administra la clave de cada proveedor. */
const CONSOLES: Record<string, string> = {
  claude: 'https://platform.claude.com',
  openai: 'https://platform.openai.com',
  deepseek: 'https://platform.deepseek.com',
  gemini: 'https://aistudio.google.com',
};

const REASONS: Record<AiFailureKind, { why: string; fix: string }> = {
  auth: {
    why: 'La clave de IA no es válida, venció o no tiene permiso.',
    fix: 'Crea una clave nueva en la cuenta del proveedor y cámbiala.',
  },
  credit: {
    why: 'La cuenta del proveedor se quedó sin saldo.',
    fix: 'Recarga saldo en la cuenta del proveedor.',
  },
  limit: {
    why: 'La cuenta llegó al tope de gasto que tiene configurado y el proveedor la pausó.',
    fix: 'Sube el tope de gasto en la cuenta del proveedor o espera a que se reinicie.',
  },
  model: {
    why: 'El modelo elegido no existe, fue retirado o la cuenta no tiene acceso a él.',
    fix: 'Elige otro modelo.',
  },
  request: {
    why: 'El proveedor rechaza la petición que envía Maya. Suele pasar cuando cambia las reglas de un modelo.',
    fix: 'Revisa los permisos de la cuenta o cambia de modelo o de proveedor mientras se corrige.',
  },
  busy: {
    why: 'El proveedor está saturado o no responde: falló varias veces seguidas.',
    fix: 'Suele pasar solo. Si se alarga, cambia de proveedor.',
  },
};

export interface AiAlertMail {
  kind: AiFailureKind;
  provider: string;
  model?: string;
  source: 'byok' | 'platform' | 'credits';
  companies: string[];
  uses: string[];
  servedBy?: string | null;
  openedAt: Date;
  resolvedAt?: Date;
  lastFailAt: Date;
  /** Se cerró por llevar un día sin fallar. */
  expired?: boolean;
  site: string;
}

export const providerName = (p: string) => PROVIDERS[p] ?? p;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const limaTime = (d: Date) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);

export function duration(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  return `${Math.round(h / 24)} días`;
}

const list = (items: string[], max = 10) =>
  items.length > max
    ? `${items.slice(0, max).join(', ')} y ${items.length - max} más`
    : items.join(', ');

const OWNER: Record<AiAlertMail['source'], string> = {
  byok: 'propia de la empresa',
  platform: 'de la IA de la plataforma',
  credits: 'del servidor de Maya',
};

/** Pantalla donde se arregla. */
function link(m: AiAlertMail): { label: string; url: string } {
  if (m.kind === 'model' || m.kind === 'request' || m.kind === 'busy') {
    if (m.source === 'platform')
      return {
        label: 'Abrir la IA de la plataforma',
        url: `${m.site}/admin/ai`,
      };
    return { label: 'Abrir los agentes de IA', url: `${m.site}/ai-agents` };
  }
  if ((m.kind === 'credit' || m.kind === 'limit') && CONSOLES[m.provider])
    return {
      label: `Abrir la cuenta de ${providerName(m.provider)}`,
      url: CONSOLES[m.provider],
    };
  if (m.source === 'byok')
    return { label: 'Cambiar la clave', url: `${m.site}/settings/ia` };
  if (m.source === 'platform')
    return { label: 'Abrir la IA de la plataforma', url: `${m.site}/admin/ai` };
  return {
    label: `Abrir la cuenta de ${providerName(m.provider)}`,
    url: CONSOLES[m.provider] ?? m.site,
  };
}

function render(
  intro: string,
  rows: [string, string][],
  action?: { label: string; url: string },
) {
  const shown = rows.filter(([, v]) => v);
  return {
    html: [
      `<p>${esc(intro)}</p>`,
      `<ul>${shown.map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v)}</li>`).join('')}</ul>`,
      action
        ? `<p><a href="${esc(action.url)}">${esc(action.label)}</a></p>`
        : '',
    ].join(''),
    text: [
      intro,
      ...shown.map(([k, v]) => `${k}: ${v}`),
      action ? `${action.label}: ${action.url}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

const facts = (m: AiAlertMail): [string, string][] => [
  [m.companies.length > 1 ? 'Empresas' : 'Empresa', list(m.companies)],
  ['Dónde', list(m.uses)],
  [
    'Proveedor',
    [providerName(m.provider), m.model].filter(Boolean).join(' · '),
  ],
  ['Clave', OWNER[m.source]],
];

export function aiDownMail(m: AiAlertMail, reminder: boolean) {
  const name = providerName(m.provider);
  const who =
    m.companies.length === 1
      ? ` en ${m.companies[0]}`
      : m.companies.length
        ? ` en ${m.companies.length} empresas`
        : '';
  const state = m.servedBy
    ? `${name} dejó de responder. El servicio sigue activo: respondió ${providerName(m.servedBy)} en su lugar.`
    : `${name} dejó de responder. Los mensajes que dependen de esta clave pueden quedarse sin respuesta.`;
  const where =
    m.source === 'credits' && m.kind === 'auth'
      ? ' Está en las variables del servidor.'
      : '';
  return {
    subject: `${reminder ? 'Sigue fallando' : 'Dejó de funcionar'}: ${name}${who}`,
    ...render(
      state,
      [
        ...facts(m),
        ['Motivo', REASONS[m.kind].why],
        ['Qué hacer', REASONS[m.kind].fix + where],
        ['Desde', `${limaTime(m.openedAt)} (hora de Lima)`],
      ],
      link(m),
    ),
  };
}

export function aiResolvedMail(m: AiAlertMail) {
  const name = providerName(m.provider);
  if (m.expired)
    return {
      subject: `Sin fallos en 24 horas: ${name}`,
      ...render(
        `${name} no ha vuelto a fallar en 24 horas. Puede que ya funcione o que hayas cambiado de clave, modelo o proveedor.`,
        [
          ...facts(m),
          ['Último fallo', `${limaTime(m.lastFailAt)} (hora de Lima)`],
        ],
      ),
    };
  const end = m.resolvedAt ?? new Date();
  return {
    subject: `Resuelto: ${name} volvió a funcionar`,
    ...render(`${name} volvió a responder.`, [
      ...facts(m),
      ['Falló durante', duration(end.getTime() - m.openedAt.getTime())],
      ['Volvió', `${limaTime(end)} (hora de Lima)`],
    ]),
  };
}
