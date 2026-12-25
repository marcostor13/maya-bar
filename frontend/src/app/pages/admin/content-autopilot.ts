import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CalendarDays, Check, Copy, ExternalLink, Link2, LucideAngularModule, Megaphone, Play, RefreshCw, Save, Send, ShieldCheck, Sparkles, X,
} from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { environment } from '../../../environments/environment';

export type Channel = 'blog' | 'linkedin' | 'facebook' | 'instagram' | 'tiktok' | 'youtube';
export const CHANNELS: Channel[] = ['blog', 'linkedin', 'facebook', 'instagram', 'tiktok', 'youtube'];
export const CHANNEL_LABEL: Record<Channel, string> = {
  blog: 'Blog', linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube Shorts',
};
/** Qué secretos pide cada red (se guardan cifrados; nunca vuelven al navegador). */
export const SECRET_HINT: Record<Exclude<Channel, 'blog'>, { account: string; secret: string }> = {
  facebook: { account: 'Id de la Página de Facebook', secret: '{"token": "token de la Página (larga duración)"}' },
  instagram: { account: 'Id de la cuenta profesional de Instagram', secret: '{"token": "token de la Página o de Instagram Login"}' },
  linkedin: { account: 'urn:li:organization:… (o urn:li:person:…)', secret: '{"token": "access token de LinkedIn"}' },
  tiktok: { account: 'Opcional (solo de referencia)', secret: '{"clientKey": "…", "clientSecret": "…", "refreshToken": "…"}' },
  youtube: { account: 'Id del canal (UC…)', secret: '{"clientId": "…", "clientSecret": "…", "refreshToken": "…"}' },
};

/** Qué exige cada red para publicar; se ve mientras no está conectada (HU138). */
export const REQUIREMENTS: Record<Exclude<Channel, 'blog'>, string[]> = {
  facebook: ['Ser administrador de la Página', 'Permisos pages_manage_posts y pages_read_engagement en la app de Meta (acceso estándar, sin revisión para la Página propia)'],
  instagram: ['Cuenta profesional enlazada a la Página', 'Permisos instagram_basic e instagram_content_publish en la app de Meta (acceso estándar, sin revisión para la cuenta propia)'],
  linkedin: ['Página de empresa: aprobación de Community Management API', 'Perfil personal: producto «Share on LinkedIn», sin revisión'],
  tiktok: ['App con Content Posting API; en modo borrador no hace falta auditoría', 'Para publicar directo y en público: auditoría de TikTok'],
  youtube: ['App de Google con YouTube Data API', 'Para que los videos queden públicos: auditoría de la app', 'Canal verificado por teléfono'],
};

/** «Conectar»: qué OAuth usa cada red (Facebook e Instagram salen del mismo login de Meta). */
export type Provider = 'meta' | 'linkedin' | 'tiktok' | 'youtube';
export type AppProvider = Exclude<Provider, 'meta'>;
export const PROVIDER_OF: Record<Exclude<Channel, 'blog'>, Provider> = {
  facebook: 'meta', instagram: 'meta', linkedin: 'linkedin', tiktok: 'tiktok', youtube: 'youtube',
};
/** Dónde se crea la app de cada red y qué nombre lleva el id. */
export const APP_HELP: Record<AppProvider, { console: string; id: string; secret: string }> = {
  linkedin: { console: 'https://www.linkedin.com/developers/apps', id: 'Client ID', secret: 'Primary Client Secret' },
  tiktok: { console: 'https://developers.tiktok.com/apps/', id: 'Client key', secret: 'Client secret' },
  youtube: { console: 'https://console.cloud.google.com/apis/credentials', id: 'ID de cliente OAuth', secret: 'Secreto del cliente' },
};

export interface Slide { title: string; body: string }
export interface Derivatives {
  linkedin: string; facebook: string; instagram: string; hashtags: string[]; slides: Slide[]; videoTitle: string; videoDescription: string;
}
export interface PostMetrics { likes?: number; comments?: number; shares?: number; views?: number; signups?: number }
/** Si lo que la red aceptó de verdad salió (HU138). */
export interface PostVerification { state: 'processing' | 'verified' | 'limited' | 'unverifiable'; detail: string; checkedAt?: string }
export interface ChannelCheck { state: 'ok' | 'missing' | 'error'; missing: string[]; notes: string[]; at: string }
export interface ContentPost {
  channel: Channel; status: 'pending' | 'publishing' | 'published' | 'failed' | 'skipped';
  scheduledFor: string; attempts: number; url?: string; error?: string; metrics?: PostMetrics;
  verification?: PostVerification | null; warning?: string | null;
}
export interface ContentPiece {
  _id: string; day: string;
  status: 'generating' | 'needs_review' | 'ready' | 'approved' | 'rejected' | 'failed' | 'done';
  pillar?: string; topic: string; slug: string; title: string; derivatives?: Derivatives;
  assets: { feed?: string[]; story?: string[]; video?: string };
  score?: number; scoreNotes: string; problems: string[]; posts: ContentPost[]; error: string;
}
export interface ChannelView {
  enabled: boolean; time: string; accountId?: string; accountName?: string; connected: boolean;
  tiktokMode?: 'direct' | 'inbox'; privacy?: string; reel?: boolean; authError?: string; check?: ChannelCheck | null;
}
export interface AutopilotConfig {
  enabled: boolean; mode: 'review' | 'auto'; days: number[]; saturdayChannels: Channel[]; pillars: string[];
  allPillars: Record<string, string>; notifyEmail: string; defaultNotifyEmail: string; maxAiCallsPerDay: number;
  cronEnabled: boolean; aiConfigured: boolean; channels: Record<Channel, ChannelView>;
  apps?: Record<AppProvider, { clientId: string; configured: boolean }>;
}
export interface Topic { day: string; pillar: string; topic: string; angle: string; keyword: string; source: 'plan' | 'manual' }
export interface RankRow { pillar: string; pieces: number; score: number; signups: number }

const STATUS_LABEL: Record<ContentPiece['status'], string> = {
  generating: 'Generando', needs_review: 'Necesita revisión', ready: 'Lista para aprobar', approved: 'Aprobada',
  rejected: 'Rechazada', failed: 'Falló', done: 'Publicada',
};
const POST_LABEL: Record<ContentPost['status'], string> = {
  pending: 'Programada', publishing: 'Publicando', published: 'Publicada', failed: 'Falló', skipped: 'No se publica',
};
const VERIFY_LABEL: Record<PostVerification['state'], string> = {
  processing: 'Por confirmar', verified: 'Confirmada', limited: 'Falta un paso', unverifiable: 'Sin confirmar',
};
const CHECK_LABEL: Record<ChannelCheck['state'], string> = {
  ok: 'Lista para publicar', missing: 'Falta para publicar:', error: 'No se pudo comprobar',
};
const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** Superadmin: contenido automático diario para el blog y las redes (HU130–HU135). */
@Component({
  selector: 'app-admin-content',
  standalone: true,
  imports: [DecimalPipe, FormsModule, LucideAngularModule],
  template: `
    <div class="page animate-fade-in">
      <div class="page-header">
        <div>
          <h1>Contenido automático</h1>
          <p class="subtitle">
            Cada día a las 6:00 se escribe una guía para el blog y sus versiones para LinkedIn, Facebook, Instagram, TikTok
            y YouTube Shorts, con láminas y video. Pasa por los controles de calidad y se publica a la hora de cada red.
          </p>
        </div>
        @if (tab() === 'piezas') {
          <button type="button" class="btn btn-primary" (click)="generate()" [disabled]="busy()" data-test="generate">
            <lucide-icon [img]="Sparkles" [size]="16" /> {{ busy() ? 'Generando… (unos minutos)' : 'Generar la de hoy' }}
          </button>
        }
      </div>

      @if (cfg(); as c) {
        @if (!c.enabled) {
          <div class="card notice" data-test="off">El piloto automático está apagado: no se genera ni se publica nada solo.
            <button type="button" class="link" (click)="tab.set('config')">Encenderlo</button></div>
        } @else if (!c.cronEnabled) {
          <div class="card notice">Encendido, pero los procesos programados solo corren en producción.</div>
        }
        @if (!c.aiConfigured) { <div class="card notice warn">Falta CLAUDE_API_KEY en el servidor.</div> }
      }

      <div class="tabs" role="tablist" aria-label="Secciones">
        @for (t of tabs; track t.id) {
          <button type="button" role="tab" class="tab" [class.active]="tab() === t.id" [attr.aria-selected]="tab() === t.id"
                  (click)="tab.set(t.id)" [attr.data-test]="'tab-' + t.id">{{ t.label }}</button>
        }
      </div>

      @switch (tab()) {
        @case ('piezas') {
          @if (!pieces().length) {
            <div class="card box empty" data-test="empty">
              <lucide-icon [img]="Megaphone" [size]="28" />
              <p>Todavía no hay piezas. Pulsa «Generar la de hoy» o enciende el piloto automático.</p>
            </div>
          }
          <div class="list">
            @for (p of pieces(); track p._id) {
              <div class="card box piece" [attr.data-test]="'piece-' + p.day">
                <button type="button" class="piece-head" (click)="toggle(p)" [attr.aria-expanded]="openId() === p._id">
                  <span class="day">{{ p.day }}</span>
                  <span class="title">{{ p.title || p.topic || 'Sin título' }}</span>
                  <span class="badge" [class]="'badge ' + statusClass(p.status)">{{ statusLabel(p.status) }}</span>
                  @if (p.score) { <span class="muted small">{{ p.score }}/10</span> }
                </button>

                @if (openId() === p._id) {
                  @if (p.error) { <p class="error">{{ p.error }}</p> }
                  @if (p.problems.length) {
                    <div class="problems" data-test="problems">
                      <strong>No se publica hasta resolver:</strong>
                      <ul>@for (x of p.problems; track $index) { <li>{{ x }}</li> }</ul>
                    </div>
                  }
                  @if (p.scoreNotes) { <p class="muted small">Evaluación: {{ p.scoreNotes }}</p> }

                  <div class="posts">
                    @for (post of p.posts; track post.channel) {
                      <div class="post" [attr.data-test]="'post-' + post.channel">
                        <strong>{{ channelLabel(post.channel) }}</strong>
                        <span class="badge" [class]="'badge ' + postClass(post.status)">{{ postLabel(post.status) }}</span>
                        <span class="muted small">{{ time(post.scheduledFor) }}</span>
                        @if (post.url) { <a [href]="post.url" target="_blank" rel="noopener" class="small">Ver <lucide-icon [img]="ExternalLink" [size]="12" /></a> }
                        @if (post.error) { <span class="small" [class.error]="post.status === 'failed'">{{ post.error }}</span> }
                        @if (post.status === 'published' && post.verification; as v) {
                          <span class="badge" [class]="'badge ' + verifyClass(v.state)" [attr.data-test]="'verify-' + post.channel">{{ verifyLabel(v.state) }}</span>
                          @if (v.state !== 'verified') { <span class="muted small">{{ v.detail }}</span> }
                        }
                        @if (post.warning) { <span class="badge badge-warning">{{ post.warning }}</span> }
                        @if (post.status === 'failed' && (p.status === 'approved' || p.status === 'done')) {
                          <button type="button" class="btn btn-ghost btn-sm" (click)="retry(p, post.channel)" [disabled]="busy()" [attr.data-test]="'retry-' + post.channel">Reintentar</button>
                        }
                      </div>
                    }
                  </div>

                  @if (p.assets.feed?.length) {
                    <div class="slides">
                      @for (src of p.assets.feed; track src) { <img [src]="src" alt="Lámina del carrusel" loading="lazy" /> }
                    </div>
                  }
                  @if (p.assets.video) { <a [href]="p.assets.video" target="_blank" rel="noopener" class="small">Ver el video vertical</a> }
                  @if (p.slug) { <a [href]="site + '/' + p.slug" target="_blank" rel="noopener" class="small">Guía: /{{ p.slug }}</a> }

                  @if (edit(); as e) {
                    <div class="texts">
                      @for (f of textFields; track f.key) {
                        <label class="field">
                          <span class="label">{{ f.label }}
                            <button type="button" class="btn-icon" (click)="copy(e[f.key])" [attr.aria-label]="'Copiar ' + f.label"><lucide-icon [img]="Copy" [size]="14" /></button>
                          </span>
                          <textarea class="textarea" rows="5" [(ngModel)]="e[f.key]" [name]="f.key" [disabled]="!editable(p)"></textarea>
                          <span class="hint">{{ e[f.key].length }} caracteres</span>
                        </label>
                      }
                      <label class="field">
                        <span class="label">Hashtags (separados por espacio)</span>
                        <input class="input" [(ngModel)]="e.tags" name="tags" [disabled]="!editable(p)" />
                      </label>
                      <div class="field">
                        <span class="label">Láminas</span>
                        @for (s of e.slides; track $index) {
                          <div class="slide-row">
                            <input class="input" [(ngModel)]="s.title" [name]="'st' + $index" [disabled]="!editable(p)" aria-label="Título de la lámina" />
                            <input class="input" [(ngModel)]="s.body" [name]="'sb' + $index" [disabled]="!editable(p)" aria-label="Texto de la lámina" />
                          </div>
                        }
                      </div>
                    </div>
                  }

                  <div class="actions">
                    @if (editable(p)) {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="save(p)" [disabled]="busy()" data-test="save-texts">
                        <lucide-icon [img]="Save" [size]="14" /> Guardar cambios
                      </button>
                    }
                    @if (p.status === 'ready' || p.status === 'needs_review') {
                      <button type="button" class="btn btn-primary btn-sm" (click)="approve(p)" [disabled]="busy() || p.problems.length > 0" data-test="approve">
                        <lucide-icon [img]="Check" [size]="14" /> Aprobar
                      </button>
                    }
                    @if (p.status === 'approved') {
                      <button type="button" class="btn btn-primary btn-sm" (click)="publish(p)" [disabled]="busy()" data-test="publish">
                        <lucide-icon [img]="Send" [size]="14" /> Publicar ahora lo pendiente
                      </button>
                    }
                    @if (hasPublished(p)) {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="verify(p)" [disabled]="busy()" data-test="verify">
                        <lucide-icon [img]="ShieldCheck" [size]="14" /> Confirmar publicación
                      </button>
                    }
                    @if (canRegenerate(p)) {
                      <button type="button" class="btn btn-ghost btn-sm" (click)="regenerate(p)" [disabled]="busy()" data-test="regenerate">
                        <lucide-icon [img]="RefreshCw" [size]="14" /> Regenerar
                      </button>
                    }
                    @if (p.status !== 'done' && p.status !== 'rejected' && p.status !== 'generating') {
                      <button type="button" class="btn btn-danger btn-sm" (click)="reject(p)" [disabled]="busy()" data-test="reject">
                        <lucide-icon [img]="X" [size]="14" /> Rechazar
                      </button>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }

        @case ('calendario') {
          <div class="card box">
            <div class="row-between">
              <h2>Temas de los próximos días</h2>
              <button type="button" class="btn btn-secondary btn-sm" (click)="plan()" [disabled]="busy()" data-test="plan">
                <lucide-icon [img]="CalendarDays" [size]="14" /> Planificar 7 días
              </button>
            </div>
            <p class="muted small">El domingo a las 5:00 se planifica la semana siguiente. Lo que edites aquí no lo cambia el plan.</p>
            <div class="table-wrap">
              <table data-test="topics">
                <thead><tr><th>Día</th><th>Pilar</th><th>Tema</th><th>Enfoque</th><th></th></tr></thead>
                <tbody>
                  @for (t of topics(); track t.day) {
                    <tr>
                      <td>{{ t.day }} <span class="muted small">{{ dayName(t.day) }}</span></td>
                      <td>
                        <select class="select" [(ngModel)]="t.pillar" [name]="'p' + t.day">
                          @for (k of pillarKeys(); track k) { <option [value]="k">{{ k }}</option> }
                        </select>
                      </td>
                      <td><input class="input" [(ngModel)]="t.topic" [name]="'t' + t.day" /></td>
                      <td><input class="input" [(ngModel)]="t.angle" [name]="'a' + t.day" /></td>
                      <td>
                        <button type="button" class="btn btn-ghost btn-sm" (click)="saveTopic(t)">Guardar</button>
                        @if (t.source === 'manual') { <span class="badge badge-neutral">A mano</span> }
                      </td>
                    </tr>
                  } @empty { <tr><td colspan="5" class="muted">Sin temas todavía. Pulsa «Planificar 7 días».</td></tr> }
                </tbody>
              </table>
            </div>
            <div class="new-topic">
              <input class="input" type="date" [(ngModel)]="newTopic.day" name="nd" aria-label="Día" />
              <select class="select" [(ngModel)]="newTopic.pillar" name="np" aria-label="Pilar">
                @for (k of pillarKeys(); track k) { <option [value]="k">{{ k }}</option> }
              </select>
              <input class="input" [(ngModel)]="newTopic.topic" name="nt" placeholder="Tema" aria-label="Tema" />
              <button type="button" class="btn btn-secondary btn-sm" (click)="saveTopic(newTopic, true)">Agregar</button>
            </div>
          </div>
        }

        @case ('redes') {
          @if (cfg(); as c) {
            <div class="channels">
              @for (ch of socials; track ch) {
                @if (chForm[ch]; as f) {
                  <div class="card box" [attr.data-test]="'channel-' + ch">
                    <div class="row-between">
                      <h2>{{ channelLabel(ch) }}</h2>
                      <span class="badge" [class]="c.channels[ch].connected ? 'badge badge-success' : 'badge badge-neutral'">
                        {{ c.channels[ch].connected ? 'Conectada' : 'Sin conectar' }}
                      </span>
                    </div>
                    @if (c.channels[ch].authError) { <p class="error small">{{ c.channels[ch].authError }}</p> }
                    @if (c.channels[ch].accountName) {
                      <p class="small">Cuenta: <strong>{{ c.channels[ch].accountName }}</strong></p>
                    }
                    @if (appOf(ch); as ap) {
                      <details class="app-creds" [open]="!c.apps?.[ap]?.configured" [attr.data-test]="'app-' + ch">
                        <summary class="small">App de {{ channelLabel(ch) }} {{ c.apps?.[ap]?.configured ? '(configurada)' : '(falta configurar)' }}</summary>
                        <p class="hint">
                          Crea la app en <a [href]="appHelp(ap).console" target="_blank" rel="noopener">la consola de desarrolladores</a>
                          y registra esta URL de redirección:
                        </p>
                        <div class="row-copy">
                          <code class="mono small">{{ redirectUri(ap) }}</code>
                          <button type="button" class="btn btn-ghost btn-sm btn-icon" (click)="copy(redirectUri(ap))" aria-label="Copiar URL de redirección">
                            <lucide-icon [img]="Copy" [size]="14" />
                          </button>
                        </div>
                        <label class="field"><span class="label">{{ appHelp(ap).id }}</span>
                          <input class="input" [(ngModel)]="appForm[ap].clientId" [name]="ch + 'cid'" /></label>
                        <label class="field"><span class="label">{{ appHelp(ap).secret }}</span>
                          <input class="input" type="password" autocomplete="off" [(ngModel)]="appForm[ap].clientSecret" [name]="ch + 'csec'"
                            [placeholder]="c.apps?.[ap]?.configured ? 'Guardado: déjalo vacío para no cambiarlo' : ''" /></label>
                        <button type="button" class="btn btn-secondary btn-sm" (click)="saveApp(ap)" [attr.data-test]="'save-app-' + ch">
                          <lucide-icon [img]="Save" [size]="14" /> Guardar app
                        </button>
                      </details>
                    }
                    @if (ch === 'linkedin') {
                      <label class="field"><span class="label">Publicar como</span>
                        <select class="select" [(ngModel)]="linkedinMode" name="limode">
                          <option value="organization">Página de empresa (requiere Community Management API)</option>
                          <option value="member">Mi perfil personal (Share on LinkedIn)</option>
                        </select>
                      </label>
                    }
                    <div class="actions">
                      <button type="button" class="btn btn-primary btn-sm" (click)="connect(ch)" [disabled]="busy()" [attr.data-test]="'connect-' + ch">
                        <lucide-icon [img]="Link2" [size]="14" />
                        {{ c.channels[ch].connected ? 'Reconectar' : 'Conectar' }}{{ ch === 'facebook' || ch === 'instagram' ? ' con Meta' : '' }}
                      </button>
                      @if (c.channels[ch].connected) {
                        <button type="button" class="btn btn-secondary btn-sm" (click)="check(ch)" [disabled]="busy()" [attr.data-test]="'check-' + ch">
                          <lucide-icon [img]="ShieldCheck" [size]="14" /> Comprobar conexión
                        </button>
                      }
                    </div>
                    @if (!c.channels[ch].connected) {
                      <div class="problems" [attr.data-test]="'requirements-' + ch">
                        <strong>Necesita para publicar:</strong>
                        <ul>@for (x of requirements(ch); track $index) { <li>{{ x }}</li> }</ul>
                      </div>
                    }
                    @if (c.channels[ch].connected && c.channels[ch].check; as k) {
                      <div class="problems" [attr.data-test]="'check-result-' + ch">
                        <strong>{{ checkLabel(k.state) }}</strong> <span class="muted small">{{ time(k.at) }}</span>
                        @if (k.missing.length || k.notes.length) {
                          <ul>
                            @for (x of k.missing; track $index) { <li class="error">{{ x }}</li> }
                            @for (x of k.notes; track $index) { <li class="muted">{{ x }}</li> }
                          </ul>
                        }
                      </div>
                    }
                    <label class="check"><input type="checkbox" [(ngModel)]="f.enabled" [name]="ch + 'en'" /> Publicar en esta red</label>
                    <label class="field"><span class="label">Hora (Lima)</span><input class="input" type="time" [(ngModel)]="f.time" [name]="ch + 'tm'" /></label>
                    <details class="manual">
                      <summary class="small">Avanzado: id y secretos a mano</summary>
                      <label class="field"><span class="label">{{ hint(ch).account }}</span><input class="input" [(ngModel)]="f.accountId" [name]="ch + 'ac'" /></label>
                      <label class="field">
                        <span class="label">Secretos (JSON)</span>
                        <textarea class="textarea mono" rows="3" [(ngModel)]="f.secret" [name]="ch + 'sc'" [placeholder]="hint(ch).secret"></textarea>
                        <span class="hint">Se guardan cifrados y no se vuelven a mostrar. Déjalo vacío para no cambiarlos.</span>
                      </label>
                    </details>
                    @if (ch === 'tiktok') {
                      <label class="field"><span class="label">Modo</span>
                        <select class="select" [(ngModel)]="f.tiktokMode" [name]="ch + 'md'">
                          <option value="inbox">Borrador en la app (publicas tú con un toque)</option>
                          <option value="direct">Publicar directo (requiere auditoría de TikTok)</option>
                        </select>
                      </label>
                      <label class="field"><span class="label">Privacidad</span><input class="input" [(ngModel)]="f.privacy" [name]="ch + 'pv'" placeholder="SELF_ONLY hasta pasar la auditoría" /></label>
                    }
                    @if (ch === 'youtube') {
                      <label class="field"><span class="label">Privacidad</span>
                        <select class="select" [(ngModel)]="f.privacy" [name]="ch + 'pv'">
                          <option value="public">Público</option><option value="unlisted">No listado</option><option value="private">Privado</option>
                        </select>
                      </label>
                    }
                    @if (ch === 'instagram') {
                      <label class="check"><input type="checkbox" [(ngModel)]="f.reel" [name]="ch + 'rl'" /> Publicar también el video como reel</label>
                    }
                    <div class="actions">
                      <button type="button" class="btn btn-primary btn-sm" (click)="saveChannel(ch)" [attr.data-test]="'save-' + ch">
                        <lucide-icon [img]="Save" [size]="14" /> Guardar
                      </button>
                      @if (c.channels[ch].connected) {
                        <button type="button" class="btn btn-ghost btn-sm" (click)="disconnect(ch)">Desconectar</button>
                      }
                    </div>
                  </div>
                }
              }
            </div>
            <p class="muted small">«Conectar» abre el inicio de sesión oficial de cada red y guarda el acceso cifrado. Paso a paso: <code>docs/contenido-automatico-redes.md</code>.</p>
          }
        }

        @case ('resultados') {
          <div class="card box">
            <div class="row-between">
              <h2>Pilares que mejor funcionan (4 semanas)</h2>
              <button type="button" class="btn btn-secondary btn-sm" (click)="refreshMetrics()" [disabled]="busy()" data-test="metrics">
                <lucide-icon [img]="RefreshCw" [size]="14" /> Actualizar métricas
              </button>
            </div>
            <p class="muted small">Puntaje = me gusta + 2 × comentarios + 3 × compartidos + vistas / 100 + 50 × empresas registradas desde la pieza.</p>
            <div class="table-wrap">
              <table data-test="ranking">
                <thead><tr><th>Pilar</th><th>Piezas</th><th>Puntaje medio</th><th>Registros</th></tr></thead>
                <tbody>
                  @for (r of ranking(); track r.pillar) {
                    <tr><td>{{ r.pillar }}</td><td>{{ r.pieces }}</td><td>{{ r.score | number: '1.0-1' }}</td><td>{{ r.signups }}</td></tr>
                  } @empty { <tr><td colspan="4" class="muted">Sin publicaciones medidas todavía.</td></tr> }
                </tbody>
              </table>
            </div>
          </div>
          <div class="card box">
            <h2>Por publicación</h2>
            <div class="table-wrap">
              <table data-test="post-metrics">
                <thead><tr><th>Día</th><th>Red</th><th>Me gusta</th><th>Comentarios</th><th>Compartidos</th><th>Vistas</th><th>Registros</th></tr></thead>
                <tbody>
                  @for (row of published(); track row.key) {
                    <tr>
                      <td>{{ row.day }}</td><td>{{ channelLabel(row.post.channel) }}</td>
                      <td>{{ row.post.metrics?.likes ?? '—' }}</td><td>{{ row.post.metrics?.comments ?? '—' }}</td>
                      <td>{{ row.post.metrics?.shares ?? '—' }}</td><td>{{ row.post.metrics?.views ?? '—' }}</td>
                      <td>{{ row.post.metrics?.signups ?? '—' }}</td>
                    </tr>
                  } @empty { <tr><td colspan="7" class="muted">Nada publicado todavía.</td></tr> }
                </tbody>
              </table>
            </div>
          </div>
        }

        @case ('config') {
          @if (cfg(); as c) {
            <div class="card box form">
              <label class="check"><input type="checkbox" [(ngModel)]="form.enabled" name="enabled" data-test="enabled" /> Piloto automático encendido</label>
              <div class="field">
                <span class="label">Modo</span>
                <label class="check"><input type="radio" [(ngModel)]="form.mode" name="mode" value="review" /> Con revisión: solo se publica lo que apruebes</label>
                <label class="check"><input type="radio" [(ngModel)]="form.mode" name="mode" value="auto" data-test="mode-auto" /> Automático: se publica salvo que lo rechaces antes de la hora</label>
              </div>
              <div class="field">
                <span class="label">Días con pieza</span>
                <div class="chips">
                  @for (d of dayNames; track $index) {
                    <label class="check"><input type="checkbox" [checked]="form.days.includes($index)" (change)="toggleDay($index)" /> {{ d }}</label>
                  }
                </div>
              </div>
              <div class="field">
                <span class="label">Redes que publican el sábado</span>
                <div class="chips">
                  @for (ch of allChannels; track ch) {
                    <label class="check"><input type="checkbox" [checked]="form.saturdayChannels.includes(ch)" (change)="toggleSat(ch)" /> {{ channelLabel(ch) }}</label>
                  }
                </div>
              </div>
              <div class="field">
                <span class="label">Pilares de contenido</span>
                <div class="chips col">
                  @for (k of pillarKeys(); track k) {
                    <label class="check"><input type="checkbox" [checked]="form.pillars.includes(k)" (change)="togglePillar(k)" /> {{ c.allPillars[k] }}</label>
                  }
                </div>
              </div>
              <label class="field"><span class="label">Hora del blog (Lima)</span><input class="input" type="time" [(ngModel)]="blogTime" name="blogTime" /></label>
              <label class="field">
                <span class="label">Correo de avisos</span>
                <input class="input" type="email" [(ngModel)]="form.notifyEmail" name="notifyEmail" [placeholder]="c.defaultNotifyEmail" />
              </label>
              <label class="field">
                <span class="label">Tope diario de llamadas a la IA</span>
                <input class="input" type="number" min="3" max="50" [(ngModel)]="form.maxAiCallsPerDay" name="maxAi" />
                <span class="hint">Una pieza usa entre 3 y 5 (guía, versiones y evaluación).</span>
              </label>
              <div class="actions">
                <button type="button" class="btn btn-primary" (click)="saveConfig()" [disabled]="busy()" data-test="save-config">
                  <lucide-icon [img]="Save" [size]="16" /> Guardar
                </button>
                <button type="button" class="btn btn-secondary" (click)="checkAi()" [disabled]="busy()" data-test="check-ai">
                  <lucide-icon [img]="ShieldCheck" [size]="16" /> Comprobar clave de Claude
                </button>
              </div>
              @if (ai(); as a) { <p class="small" [class.error]="!a.ok" data-test="ai-result">{{ a.detail }}</p> }
            </div>
          }
        }
      }
    </div>
  `,
  styles: [`
    .page { padding: 32px 40px; width: 100%; box-sizing: border-box; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 20px; }
    .page-header h1 { margin-bottom: 4px; font-size: 26px; font-family: var(--font-heading); }
    .subtitle { color: var(--color-text-muted); margin: 0; max-width: 760px; }
    .notice { padding: 14px 20px; margin-bottom: 16px; color: var(--color-text-muted); }
    .notice.warn { color: var(--color-text-main); border: 1px solid var(--color-warning); }
    .tabs { display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; }
    .tab { border: 1px solid var(--color-border); background: var(--color-bg-light); border-radius: 9999px; padding: 8px 18px; cursor: pointer; font: inherit; color: var(--color-text-main); }
    .tab.active { background: var(--color-brand); border-color: var(--color-brand); color: #fff; }
    .box { padding: 24px; display: grid; gap: 14px; margin-bottom: 20px; }
    .box h2 { font-size: 17px; margin: 0; font-family: var(--font-heading); }
    .empty { justify-items: center; text-align: center; color: var(--color-text-muted); }
    .list { display: grid; gap: 0; }
    .piece-head { display: flex; align-items: center; gap: 12px; background: none; border: 0; padding: 0; cursor: pointer; font: inherit; color: var(--color-text-main); text-align: left; flex-wrap: wrap; }
    .piece-head .day { font-weight: 600; min-width: 96px; }
    .piece-head .title { flex: 1; min-width: 200px; font-family: var(--font-heading); }
    .problems { background: var(--color-bg-app); border-radius: var(--radius-md, 12px); padding: 12px 16px; font-size: 14px; }
    .problems ul { margin: 6px 0 0; padding-left: 20px; }
    .posts { display: grid; gap: 8px; }
    .post { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 14px; }
    .post strong { min-width: 120px; }
    .slides { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px; }
    .slides img { width: 150px; height: auto; border-radius: var(--radius-md, 12px); border: 1px solid var(--color-border); }
    .texts { display: grid; gap: 14px; }
    .slide-row { display: grid; grid-template-columns: 1fr 2fr; gap: 8px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .row-between { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .channels { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; align-items: start; }
    .app-creds, .manual { display: grid; gap: 10px; padding: 12px 14px; border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    .app-creds summary, .manual summary { cursor: pointer; color: var(--color-text-muted); }
    .row-copy { display: flex; align-items: center; gap: 6px; }
    .row-copy code { overflow-wrap: anywhere; }
    .new-topic { display: grid; grid-template-columns: 160px 180px 1fr auto; gap: 8px; }
    .chips { display: flex; gap: 14px; flex-wrap: wrap; }
    .chips.col { flex-direction: column; gap: 6px; }
    .form { max-width: 760px; gap: 20px; }
    .field { display: grid; gap: 6px; }
    .label { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 14px; }
    .check { display: flex; align-items: center; gap: 8px; font-size: 14px; }
    .hint { font-size: 12px; color: var(--color-text-muted); margin: 0; }
    .mono { font-family: ui-monospace, monospace; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--color-border); vertical-align: top; font-size: 14px; }
    .muted { color: var(--color-text-muted); }
    .small { font-size: 12px; }
    .error { color: var(--color-error); margin: 0; }
    .link { background: none; border: 0; padding: 0; color: var(--color-brand); cursor: pointer; font: inherit; }
    @media (max-width: 640px) { .page { padding: 20px 16px; } .page-header { flex-direction: column; } .new-topic, .slide-row { grid-template-columns: 1fr; } }
  `],
})
export class AdminContentComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private api = `${environment.apiUrl}/admin/content`;
  readonly site = 'https://mayacrm.site';

  readonly Sparkles = Sparkles; readonly Megaphone = Megaphone; readonly ExternalLink = ExternalLink; readonly Copy = Copy;
  readonly Save = Save; readonly Check = Check; readonly Send = Send; readonly RefreshCw = RefreshCw; readonly X = X;
  readonly CalendarDays = CalendarDays; readonly Play = Play; readonly Link2 = Link2; readonly ShieldCheck = ShieldCheck;

  readonly tabs = [
    { id: 'piezas', label: 'Piezas' }, { id: 'calendario', label: 'Calendario' }, { id: 'redes', label: 'Redes' },
    { id: 'resultados', label: 'Resultados' }, { id: 'config', label: 'Configuración' },
  ] as const;
  readonly tab = signal<(typeof this.tabs)[number]['id']>('piezas');
  readonly allChannels = CHANNELS;
  readonly socials = CHANNELS.filter((c) => c !== 'blog') as Exclude<Channel, 'blog'>[];
  readonly dayNames = DAYS;
  readonly textFields = [
    { key: 'linkedin', label: 'LinkedIn' }, { key: 'facebook', label: 'Facebook' }, { key: 'instagram', label: 'Instagram' },
    { key: 'videoTitle', label: 'Título del video (TikTok y YouTube)' }, { key: 'videoDescription', label: 'Descripción del video' },
  ] as const;

  readonly cfg = signal<AutopilotConfig | null>(null);
  readonly pieces = signal<ContentPiece[]>([]);
  readonly topics = signal<Topic[]>([]);
  readonly ranking = signal<RankRow[]>([]);
  readonly busy = signal(false);
  readonly ai = signal<{ ok: boolean; detail: string } | null>(null);
  readonly openId = signal<string | null>(null);
  readonly edit = signal<(Omit<Derivatives, 'hashtags'> & { tags: string }) | null>(null);

  readonly pillarKeys = computed(() => Object.keys(this.cfg()?.allPillars ?? {}));
  readonly published = computed(() =>
    this.pieces().flatMap((p) =>
      p.posts.filter((x) => x.status === 'published' && x.channel !== 'blog').map((post) => ({ key: p._id + post.channel, day: p.day, post })),
    ),
  );

  form = { enabled: false, mode: 'review' as 'review' | 'auto', days: [] as number[], saturdayChannels: [] as Channel[], pillars: [] as string[], notifyEmail: '', maxAiCallsPerDay: 12 };
  blogTime = '08:00';
  chForm: Partial<Record<Exclude<Channel, 'blog'>, { enabled: boolean; time: string; accountId: string; secret: string; tiktokMode: 'direct' | 'inbox'; privacy: string; reel: boolean }>> = {};
  appForm: Record<AppProvider, { clientId: string; clientSecret: string }> = {
    linkedin: { clientId: '', clientSecret: '' }, tiktok: { clientId: '', clientSecret: '' }, youtube: { clientId: '', clientSecret: '' },
  };
  linkedinMode: 'organization' | 'member' = 'organization';
  newTopic: Topic = { day: '', pillar: 'funcion', topic: '', angle: '', keyword: '', source: 'manual' };

  ngOnInit() {
    this.readOAuthResult();
    this.loadConfig();
    this.loadPieces();
    this.http.get<Topic[]>(`${this.api}/topics`).subscribe({ next: (t) => this.topics.set(t), error: () => undefined });
    this.http.get<RankRow[]>(`${this.api}/ranking`).subscribe({ next: (r) => this.ranking.set(r), error: () => undefined });
  }

  private loadConfig() {
    this.http.get<AutopilotConfig>(`${this.api}/config`).subscribe({
      next: (c) => this.applyConfig(c),
      error: (err) => this.toast.error(err.error?.message || 'No se pudo cargar la configuración'),
    });
  }

  private applyConfig(c: AutopilotConfig) {
    this.cfg.set(c);
    this.form = {
      enabled: c.enabled, mode: c.mode, days: [...c.days], saturdayChannels: [...c.saturdayChannels], pillars: [...c.pillars],
      notifyEmail: c.notifyEmail, maxAiCallsPerDay: c.maxAiCallsPerDay,
    };
    this.blogTime = c.channels.blog.time;
    for (const ap of ['linkedin', 'tiktok', 'youtube'] as AppProvider[])
      this.appForm[ap] = { clientId: c.apps?.[ap]?.clientId ?? '', clientSecret: '' };
    for (const ch of this.socials) {
      const v = c.channels[ch];
      this.chForm[ch] = {
        enabled: v.enabled, time: v.time, accountId: v.accountId ?? '', secret: '',
        tiktokMode: v.tiktokMode ?? 'inbox', privacy: v.privacy ?? (ch === 'youtube' ? 'public' : ''), reel: !!v.reel,
      };
    }
  }

  private loadPieces() {
    this.http.get<ContentPiece[]>(`${this.api}/pieces`).subscribe({
      next: (p) => this.pieces.set(p),
      error: (err) => this.toast.error(err.error?.message || 'No se pudieron cargar las piezas'),
    });
  }

  private replace(p: ContentPiece) {
    this.pieces.update((list) => [p, ...list.filter((x) => x._id !== p._id && x.day !== p.day)].sort((a, b) => b.day.localeCompare(a.day)));
    if (this.openId() === p._id) this.fillEdit(p);
  }

  private fillEdit(p: ContentPiece) {
    const d = p.derivatives;
    this.edit.set(d ? { ...d, slides: d.slides.map((s) => ({ ...s })), tags: d.hashtags.map((h) => `#${h}`).join(' ') } : null);
  }

  private run<T>(req: import('rxjs').Observable<T>, ok: string, done: (v: T) => void, fail = 'No se pudo completar') {
    this.busy.set(true);
    req.subscribe({
      next: (v) => { this.busy.set(false); done(v); this.toast.success(ok); },
      error: (err) => { this.busy.set(false); this.toast.error(err.error?.message || fail); },
    });
  }

  toggle(p: ContentPiece) {
    if (this.openId() === p._id) { this.openId.set(null); this.edit.set(null); return; }
    this.openId.set(p._id);
    this.fillEdit(p);
  }

  editable(p: ContentPiece) { return ['ready', 'needs_review', 'approved'].includes(p.status) && !!p.derivatives; }
  canRegenerate(p: ContentPiece) { return !p.posts.some((x) => x.status === 'published') && p.status !== 'generating'; }

  generate() {
    this.run(this.http.post<ContentPiece>(`${this.api}/pieces`, {}), 'Pieza generada', (p) => { this.replace(p); this.openId.set(p._id); this.fillEdit(p); }, 'No se pudo generar');
  }

  save(p: ContentPiece) {
    const e = this.edit();
    if (!e) return;
    const { tags, ...rest } = e;
    const body = { ...rest, hashtags: tags.split(/[\s,]+/).map((t) => t.replace(/^#+/, '')).filter(Boolean) };
    this.run(this.http.put<ContentPiece>(`${this.api}/pieces/${p._id}`, body), 'Cambios guardados', (x) => this.replace(x));
  }

  approve(p: ContentPiece) {
    this.run(this.http.post<ContentPiece>(`${this.api}/pieces/${p._id}/approve`, {}), 'Aprobada: se publica a la hora de cada red', (x) => this.replace(x));
  }

  publish(p: ContentPiece, channel?: Channel) {
    this.run(this.http.post<ContentPiece>(`${this.api}/pieces/${p._id}/publish`, channel ? { channel } : {}), 'Publicación lanzada', (x) => this.replace(x));
  }

  /** Un corte puede ocultar una publicación que sí salió: se confirma antes de repetirla. */
  async retry(p: ContentPiece, channel: Channel) {
    const ok = await this.confirm.confirm({
      title: `Reintentar en ${CHANNEL_LABEL[channel]}`,
      message: 'Revisa antes en la red que la publicación no haya salido: si salió, quedará duplicada.',
      confirmText: 'Publicar de nuevo',
    });
    if (ok) this.publish(p, channel);
  }

  hasPublished(p: ContentPiece) { return p.posts.some((x) => x.status === 'published'); }

  /** Pregunta a cada red si la publicación salió; no publica nada. */
  verify(p: ContentPiece) {
    this.run(this.http.post<ContentPiece>(`${this.api}/pieces/${p._id}/verify`, {}), 'Publicación revisada', (x) => this.replace(x), 'No se pudo confirmar');
  }

  /** Actualiza solo el estado de la red: no pisa lo que se esté editando en los formularios. */
  check(ch: Exclude<Channel, 'blog'>) {
    this.busy.set(true);
    this.http.post<AutopilotConfig>(`${this.api}/channels/${ch}/check`, {}).subscribe({
      next: (c) => {
        this.busy.set(false);
        this.cfg.set(c);
        const state = c.channels[ch].check?.state;
        if (state === 'ok') this.toast.success(`${CHANNEL_LABEL[ch]}: lista para publicar`);
        else this.toast.error(`${CHANNEL_LABEL[ch]}: ${state === 'missing' ? 'todavía no puede publicar' : 'no se pudo comprobar'}`);
      },
      error: (err) => { this.busy.set(false); this.toast.error(err.error?.message || 'No se pudo comprobar'); },
    });
  }

  checkAi() {
    this.busy.set(true);
    this.http.post<{ ok: boolean; detail: string }>(`${this.api}/ai-check`, {}).subscribe({
      next: (r) => { this.busy.set(false); this.ai.set(r); if (r.ok) this.toast.success(r.detail); else this.toast.error(r.detail); },
      error: (err) => { this.busy.set(false); this.toast.error(err.error?.message || 'No se pudo comprobar'); },
    });
  }

  async regenerate(p: ContentPiece) {
    const ok = await this.confirm.confirm({
      title: 'Regenerar la pieza', message: 'Se descartan la guía y los textos actuales y se escriben de nuevo.', confirmText: 'Regenerar',
    });
    if (ok) this.run(this.http.post<ContentPiece>(`${this.api}/pieces/${p._id}/regenerate`, {}), 'Pieza regenerada', (x) => {
      this.pieces.update((list) => list.filter((y) => y._id !== p._id));
      this.replace(x); this.openId.set(x._id); this.fillEdit(x);
    });
  }

  async reject(p: ContentPiece) {
    const ok = await this.confirm.confirm({
      title: 'Rechazar la pieza', message: 'No se publicará en ninguna red y la guía queda descartada.', confirmText: 'Rechazar', danger: true,
    });
    if (ok) this.run(this.http.post<ContentPiece>(`${this.api}/pieces/${p._id}/reject`, {}), 'Pieza rechazada', (x) => this.replace(x));
  }

  plan() {
    this.run(this.http.post<Topic[]>(`${this.api}/plan`, {}), 'Semana planificada', () =>
      this.http.get<Topic[]>(`${this.api}/topics`).subscribe((t) => this.topics.set(t)));
  }

  saveTopic(t: Topic, isNew = false) {
    if (!t.day || !t.topic.trim()) { this.toast.error('Elige el día y escribe el tema'); return; }
    this.run(this.http.put<Topic>(`${this.api}/topics/${t.day}`, { pillar: t.pillar, topic: t.topic, angle: t.angle, keyword: t.keyword }), 'Tema guardado', (saved) => {
      this.topics.update((list) => [...list.filter((x) => x.day !== saved.day), saved].sort((a, b) => a.day.localeCompare(b.day)));
      if (isNew) this.newTopic = { day: '', pillar: t.pillar, topic: '', angle: '', keyword: '', source: 'manual' };
    });
  }

  saveChannel(ch: Exclude<Channel, 'blog'>) {
    const f = this.chForm[ch];
    if (!f) return;
    const body: Record<string, unknown> = { enabled: f.enabled, time: f.time, accountId: f.accountId, tiktokMode: f.tiktokMode, privacy: f.privacy, reel: f.reel };
    if (f.secret.trim()) body['secret'] = f.secret.trim();
    this.run(this.http.put<AutopilotConfig>(`${this.api}/channels/${ch}`, body), `${CHANNEL_LABEL[ch]} guardado`, (c) => this.applyConfig(c));
  }

  /** Vuelta del «Conectar»: el backend redirige aquí con `?oauth=ok|error`. */
  private readOAuthResult() {
    if (typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search);
    const result = q.get('oauth');
    if (q.get('tab') === 'redes') this.tab.set('redes');
    if (!result) return;
    if (result === 'ok') this.toast.success(`Conectado: ${q.get('account') || q.get('provider')}`);
    else this.toast.error(q.get('reason') || 'No se pudo conectar');
    window.history.replaceState(null, '', window.location.pathname);
  }

  appOf(ch: Exclude<Channel, 'blog'>): AppProvider | null {
    const p = PROVIDER_OF[ch];
    return p === 'meta' ? null : p;
  }
  appHelp(ap: AppProvider) { return APP_HELP[ap]; }
  redirectUri(p: Provider) { return `${environment.apiUrl}/content-oauth/${p}/callback`; }

  saveApp(ap: AppProvider) {
    const f = this.appForm[ap];
    if (!f.clientId.trim()) { this.toast.error('Falta el id de la app'); return; }
    const body: Record<string, string> = { clientId: f.clientId.trim() };
    if (f.clientSecret.trim()) body['clientSecret'] = f.clientSecret.trim();
    this.run(this.http.put<AutopilotConfig>(`${this.api}/apps/${ap}`, body), 'App guardada', (c) => this.applyConfig(c));
  }

  /** Pide la URL de autorización y lleva el navegador a la red. */
  connect(ch: Exclude<Channel, 'blog'>) {
    const p = PROVIDER_OF[ch];
    const mode = p === 'linkedin' ? this.linkedinMode : p === 'tiktok' ? this.chForm.tiktok?.tiktokMode ?? 'inbox' : '';
    this.busy.set(true);
    this.http.get<{ url: string }>(`${this.api}/oauth/${p}/start`, { params: mode ? { mode } : {} }).subscribe({
      next: ({ url }) => this.go(url),
      error: (err) => { this.busy.set(false); this.toast.error(err.error?.message || 'No se pudo iniciar la conexión'); },
    });
  }

  /** Separado para poder simularlo en las pruebas. */
  go(url: string) { window.location.href = url; }

  async disconnect(ch: Exclude<Channel, 'blog'>) {
    const ok = await this.confirm.confirm({
      title: `Desconectar ${CHANNEL_LABEL[ch]}`, message: 'Se borran los secretos guardados y la red deja de publicar sola.', confirmText: 'Desconectar', danger: true,
    });
    if (ok) this.run(this.http.put<AutopilotConfig>(`${this.api}/channels/${ch}`, { secret: '', enabled: false }), 'Red desconectada', (c) => this.applyConfig(c));
  }

  saveConfig() {
    const c = this.cfg();
    this.run(this.http.put<AutopilotConfig>(`${this.api}/config`, { ...this.form, maxAiCallsPerDay: Number(this.form.maxAiCallsPerDay) }), 'Configuración guardada', (v) => {
      this.applyConfig(v);
      if (c && this.blogTime !== c.channels.blog.time)
        this.http.put<AutopilotConfig>(`${this.api}/channels/blog`, { time: this.blogTime }).subscribe((x) => this.applyConfig(x));
    });
  }

  refreshMetrics() {
    this.run(this.http.post<RankRow[]>(`${this.api}/metrics`, {}), 'Métricas actualizadas', (r) => { this.ranking.set(r); this.loadPieces(); });
  }

  toggleDay(i: number) { this.form.days = this.form.days.includes(i) ? this.form.days.filter((d) => d !== i) : [...this.form.days, i].sort(); }
  toggleSat(ch: Channel) { this.form.saturdayChannels = this.form.saturdayChannels.includes(ch) ? this.form.saturdayChannels.filter((c) => c !== ch) : [...this.form.saturdayChannels, ch]; }
  togglePillar(k: string) { this.form.pillars = this.form.pillars.includes(k) ? this.form.pillars.filter((p) => p !== k) : [...this.form.pillars, k]; }

  copy(text: string) {
    navigator.clipboard?.writeText(text).then(() => this.toast.success('Copiado'), () => this.toast.error('No se pudo copiar'));
  }

  requirements(ch: Exclude<Channel, 'blog'>) { return REQUIREMENTS[ch]; }
  hint(ch: Exclude<Channel, 'blog'>) { return SECRET_HINT[ch]; }
  channelLabel(ch: Channel) { return CHANNEL_LABEL[ch]; }
  statusLabel(s: ContentPiece['status']) { return STATUS_LABEL[s]; }
  postLabel(s: ContentPost['status']) { return POST_LABEL[s]; }
  statusClass(s: ContentPiece['status']) {
    return s === 'done' || s === 'approved' ? 'badge-success' : s === 'failed' || s === 'rejected' ? 'badge-danger' : s === 'needs_review' ? 'badge-warning' : 'badge-neutral';
  }
  postClass(s: ContentPost['status']) {
    return s === 'published' ? 'badge-success' : s === 'failed' ? 'badge-danger' : s === 'pending' ? 'badge-info' : 'badge-neutral';
  }
  verifyLabel(s: PostVerification['state']) { return VERIFY_LABEL[s]; }
  verifyClass(s: PostVerification['state']) { return s === 'verified' ? 'badge-success' : s === 'processing' ? 'badge-info' : 'badge-warning'; }
  checkLabel(s: ChannelCheck['state']) { return CHECK_LABEL[s]; }
  dayName(day: string) { return DAYS[new Date(`${day}T12:00:00-05:00`).getUTCDay()]; }
  time(d: string) {
    return new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(d));
  }
}
