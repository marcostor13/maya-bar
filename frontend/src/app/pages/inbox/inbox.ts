import { Component, OnInit, OnDestroy, DestroyRef, effect, inject, signal, computed, ElementRef, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  LucideAngularModule, MessagesSquare, Send, Paperclip, Image as ImageIcon, Video, FileText,
  Mic, Square, Bot, Plug, Search, Check, CheckCheck, Clock, AlertCircle, X, Trash2, ArrowLeft,
  Download, MapPin, Instagram, Facebook, Globe, RefreshCw, Smile, UserRound, Phone, PhoneForwarded,
  UserPlus, ContactRound, Target, MoreVertical, Tag, Ban as BanIcon,
  CheckCheck as ReadIcon, Reply, Sparkles, Link2, Mail, SquarePen, MessageCircle,
  CalendarPlus, ListChecks, ShieldBan, ShieldCheck, Users, UserCheck, UserMinus, Hand, Megaphone,
  SquareCheck, WifiOff, Copy, CircleDollarSign,
} from 'lucide-angular';
import { AuthService } from '../../auth/auth.service';
import { ToastService } from '../../shared/toast';
import { CallsService } from '../../shared/calls/calls.service';
import { ConfirmService } from '../../shared/confirm';
import { RichText } from '../../shared/rich-text';
import { LongPressDirective } from '../../shared/long-press';
import { AppChromeService } from '../../shared/app-chrome';
import { ConversationsRealtimeService } from '../../shared/conversations-realtime';
import { PushService } from '../../shared/push.service';
import { NativePushService } from '../../core/push.service';
import { silentRequest } from '../../shared/loader';
import { PlatformService } from '../../core/platform.service';
import { EmailComposeComponent } from './email-compose';
import { InboxActionsComponent, type ActionKind } from './inbox-actions';
import { InboxFiltersComponent } from './inbox-filters';
import { BlockDialogComponent, type BlockDialogResult } from './block-dialog';
import { SaleDialogComponent, type SaleDialogResult } from './sale-dialog';
import { InboxTrashComponent } from './inbox-trash';
import { highlightParts } from './search-highlight';
import { mergeMessages } from './merge-messages';
import { WaTemplatePickerComponent } from './wa-template-picker';
import { windowState, formatLeft, type ChatWindow } from './wa-window';
import { OutboxService, newClientId, type OutboxBody, type OutboxItem } from '../../shared/outbox';
import { InboxBlockedComponent } from './inbox-blocked';
import { ContactCareComponent } from '../customers/contact-care';
import { StoreOrdersComponent } from '../customers/store-orders';
import type { OwnerRef } from '../../core/api/contact-care-api.service';

import { environment } from '../../../environments/environment';
const API = environment.apiUrl;

/** Etapas del embudo, para nombrar las oportunidades del contacto en el chat. */
const LEAD_STAGE_LABELS: Record<string, string> = {
  new: 'Nuevo', contacted: 'Contactado', qualified: 'Calificado',
  proposal: 'Propuesta', negotiation: 'Negociación', won: 'Ganado', lost: 'Perdido',
};

/** Etapas en las que tiene sentido dar de alta algo desde un chat: las
 *  cerradas (ganado/perdido) no se eligen al crear. */
const PIPELINE_STAGES = ['new', 'contacted', 'qualified', 'proposal', 'negotiation'] as const;

/** Sugerencias de partida cuando el tenant todavía no tiene etiquetas propias. */
const SUGGESTED_TAGS = ['Interesado', 'Cotización', 'Reserva', 'VIP', 'Frecuente', 'No interesado'];

type MsgType =
  | 'text' | 'image' | 'video' | 'audio' | 'voice'
  | 'document' | 'sticker' | 'location' | 'contact' | 'unsupported';
/** `queued`: solo en el dispositivo, sin red; sale solo al volver (HU24). */
type MsgStatus = 'queued' | 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

interface Msg {
  _id: string;
  conversationId: string;
  direction: 'in' | 'out';
  author: 'customer' | 'agent' | 'human' | 'system';
  /** Enviado por la API de integraciones (HU13): nombre del acceso. */
  apiAccessName?: string;
  /** Salió como plantilla de WhatsApp (HU27). */
  template?: { name: string };
  type: MsgType;
  text: string;
  mediaUrl?: string;
  mimeType?: string;
  filename?: string;
  size?: number;
  latitude?: number;
  longitude?: number;
  locationName?: string;
  /** Lo que dice el adjunto: transcripción del audio, descripción de la imagen
   *  o del video, contenido del documento. Lo calcula el backend al recibirlo. */
  transcript?: string;
  /** Botones o lista nativa de WhatsApp que mandó el agente con el texto. */
  options?: string[];
  status: MsgStatus;
  error?: string;
  at: string;
  /** Mensaje citado, como en WhatsApp. */
  replyToId?: string;
  /** Historia, mención o publicación de la que viene (Instagram/Messenger, HU119). */
  context?: { kind: 'story_reply' | 'story_mention' | 'share'; url?: string };
  /** Emoji con el que reaccionó el cliente (HU119). */
  reaction?: string;
  /** Producto enviado como tarjeta en Instagram/Messenger (HU120). */
  card?: { title: string; subtitle?: string; url?: string };
  /** Solo correo: asunto del mensaje. */
  subject?: string;
  /** El cliente mandó un adjunto que el canal no entregó o no se pudo bajar. */
  mediaUnavailable?: boolean;
  /** Tipo tal como lo nombró el proveedor; explica lo no soportado. */
  rawType?: string;
  /** Id que le puso el dispositivo al escribirlo (HU24). */
  clientId?: string;
}

/** Por qué no se puede mostrar un mensaje, según el tipo que dio WhatsApp. */
const UNSUPPORTED_LABEL: Record<string, string> = {
  ciphertext: 'WhatsApp aún no pudo descifrar este mensaje. Pídele al cliente que lo reenvíe.',
  unsupported: 'WhatsApp no entregó el contenido de este mensaje (puede ser "ver una vez", un evento o un mensaje de canal). Pídele al cliente que lo reenvíe.',
  unavailable: 'WhatsApp no pudo entregar este mensaje. Suele pasar con el primer mensaje cuando el número también se usa en la app WhatsApp Business. Pídele al cliente que lo reenvíe.',
  'unsupported:edit': 'El cliente editó un mensaje anterior. WhatsApp no envía el texto corregido: pídele que lo escriba de nuevo si lo necesitas.',
  'unsupported:poll_creation': 'El cliente envió una encuesta. WhatsApp no entrega encuestas a las empresas: pídele las opciones por mensaje.',
  'unsupported:poll_update': 'El cliente votó en una encuesta. WhatsApp no entrega el voto.',
  'unsupported:pin': 'El cliente fijó un mensaje en el chat.',
  'unsupported:unknown': 'WhatsApp recibió un mensaje que ni Meta sabe clasificar (por ejemplo, un formato nuevo o un mensaje de un servicio de Meta) y no entrega su contenido. Pídele al cliente que lo escriba de nuevo como texto.',
  'unsupported:view_once': 'El cliente envió una foto o video de "ver una vez". WhatsApp no lo entrega a las empresas: pídele que lo reenvíe normal.',
};

/** Nombre del adjunto que no llegó, para el aviso dentro de la burbuja. */
const MEDIA_LABEL: Partial<Record<MsgType, string>> = {
  image: 'una foto', video: 'un video', audio: 'un audio', voice: 'una nota de voz',
  document: 'un documento', sticker: 'un sticker',
};

/** Cómo se resume un adjunto cuando se cita un mensaje sin texto. */
/** Prefijo de las burbujas provisionales: aún no tienen id del servidor. */
const TEMP_PREFIX = 'tmp-';

/** Estado de la burbuja según el estado en la cola del dispositivo. */
const OUTBOX_STATUS: Record<OutboxItem['state'], MsgStatus> = {
  queued: 'queued',
  sending: 'pending',
  failed: 'failed',
};

/** Tope de altura del campo de escritura, en píxeles. */
const COMPOSER_MAX_PX = 140;

/** Cómo se titula la lectura del adjunto en la burbuja. */
const TRANSCRIPT_LABEL: Record<string, string> = {
  voice: 'Transcripción', audio: 'Transcripción', video: 'Lo que muestra el video',
  image: 'Lo que muestra la imagen', document: 'Contenido del documento',
};

const MEDIA_PREVIEW: Record<string, string> = {
  image: '📷 Foto', video: '🎥 Video', audio: '🎧 Audio', voice: '🎤 Nota de voz',
  document: '📄 Documento', sticker: 'Sticker', location: '📍 Ubicación', contact: '👤 Contacto',
};

type Channel = 'whatsapp' | 'instagram' | 'messenger' | 'email' | 'web';

/** La bandeja separa los chats (mensajería instantánea) del correo. */
type Box = 'chats' | 'email';

/** Canales de chat en el orden en que se muestran en las pestañas. */
const CHAT_CHANNELS = ['whatsapp', 'instagram', 'messenger', 'web'] as const;

/** Canales soportados en el orden en que se muestran en las pestañas. */
const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'messenger', label: 'Messenger' },
  { key: 'web', label: 'Chat web' },
  { key: 'email', label: 'Correo' },
];

interface Conv {
  _id: string;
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

/** Cuenta conectada (WhatsApp, Instagram o Messenger) por la que entran las conversaciones. */
interface InboxAccount {
  _id: string;
  channel: Channel;
  label: string;
  detail: string;
  active: boolean;
  isDefault: boolean;
  /** Conversaciones de esta cuenta, para que el selector sea informativo. */
  total: number;
  unread: number;
}

type Filter = 'all' | 'unread' | 'auto' | 'mine' | 'unassigned';

/** Persona del equipo a la que se puede asignar un chat. */
interface TeamMember { _id: string; name: string; role: string }

const SUPERVISOR_ROLES = ['SUPERADMIN', 'TENANT_ADMIN', 'MANAGER'];

const EMOJIS = [
  '😀', '😂', '🥰', '😍', '😊', '👍', '🙏', '👏', '🔥', '🎉',
  '❤️', '💜', '✅', '❌', '⏰', '📍', '📞', '🍻', '🍽️', '🥳',
];

@Component({
  selector: 'app-inbox',
  standalone: true,
  imports: [LongPressDirective, FormsModule, RichText, LucideAngularModule, EmailComposeComponent, InboxActionsComponent, InboxFiltersComponent, ContactCareComponent, StoreOrdersComponent,
    BlockDialogComponent, SaleDialogComponent, InboxTrashComponent, InboxBlockedComponent, WaTemplatePickerComponent],
  host: { '(document:paste)': 'onPaste($event)' },
  template: `
    <div class="inbox" [class.thread-open]="selectedId()">

      @if (blockDialog(); as d) {
        <app-block-dialog
          [mode]="d.mode"
          [count]="d.convs.length"
          [name]="d.convs.length === 1 ? displayName(d.convs[0]) : ''"
          [canAllChannels]="d.convs.some(c => !!c.customerId)"
          (confirmed)="onBlockConfirmed($event)"
          (cancelled)="blockDialog.set(null)" />
      }
      @if (trashOpen()) {
        <app-inbox-trash (closed)="trashOpen.set(false)" (restored)="onRestored($event)" />
      }
      @if (blockedOpen()) {
        <app-inbox-blocked (closed)="blockedOpen.set(false)" />
      }

      <!-- ══ Lista de chats ══ -->
      <aside class="chat-list">
        <div class="list-head">
          <div class="list-title">
            <h1>Conversaciones</h1>
            <div class="list-title-actions">
              @if (box() === 'email') {
                <button class="btn btn-sm btn-primary compose-btn" (click)="openCompose()" title="Escribir un correo nuevo">
                  <lucide-icon [img]="SquarePen" [size]="15" [strokeWidth]="2.4"></lucide-icon>
                  <span>Redactar</span>
                </button>
              }
              <button class="btn-icon btn-ghost" (click)="reload()" title="Actualizar" aria-label="Actualizar">
                <lucide-icon [img]="RefreshCw" [size]="18" [strokeWidth]="2.2"></lucide-icon>
              </button>
              <div class="lm-wrap">
                <button class="btn-icon btn-ghost" (click)="listMenu.set(!listMenu())" title="Más opciones"
                  aria-label="Más opciones de la bandeja" aria-haspopup="menu" [attr.aria-expanded]="listMenu()">
                  <lucide-icon [img]="MoreVertical" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                </button>
                @if (listMenu()) {
                  <div class="lm-backdrop" (click)="listMenu.set(false)"></div>
                  <div class="lm-pop" role="menu">
                    @if (canDelete()) {
                      <button type="button" role="menuitem" (click)="startSelecting()">
                        <lucide-icon [img]="SquareCheck" [size]="16" [strokeWidth]="2.2"></lucide-icon> Seleccionar
                      </button>
                      <button type="button" role="menuitem" (click)="openTrash()">
                        <lucide-icon [img]="Trash2" [size]="16" [strokeWidth]="2.2"></lucide-icon> Papelera
                      </button>
                    }
                    <button type="button" role="menuitem" (click)="openBlocked()">
                      <lucide-icon [img]="ShieldBan" [size]="16" [strokeWidth]="2.2"></lucide-icon> Contactos bloqueados
                    </button>
                    @if (isSupervisor()) {
                      <button type="button" role="menuitem" (click)="agentCatchUp()">
                        <lucide-icon [img]="Bot" [size]="16" [strokeWidth]="2.2"></lucide-icon> Responder pendientes con el agente
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
          @if (hasEmail()) {
            <div class="box-tabs" role="tablist" aria-label="Tipo de conversación">
              @for (b of boxTabs(); track b.key) {
                <button class="box-tab" role="tab" [class.active]="box() === b.key"
                  [attr.aria-selected]="box() === b.key" (click)="setBox(b.key)">
                  <lucide-icon [img]="b.key === 'email' ? Mail : MessageCircle" [size]="16" [strokeWidth]="2.3"></lucide-icon>
                  {{ b.label }}
                  @if (b.unread > 0) { <span class="tab-badge">{{ b.unread }}</span> }
                </button>
              }
            </div>
          }
          <div class="search-wrap">
            <lucide-icon class="search-icon" [img]="Search" [size]="17" [strokeWidth]="2.2"></lucide-icon>
            <input
              class="input search-input"
              type="search"
              [placeholder]="box() === 'email' ? 'Buscar por nombre, correo, asunto o mensaje' : 'Buscar por nombre, número o mensaje'"
              [ngModel]="search()"
              (ngModelChange)="onSearch($event)"
              aria-label="Buscar conversaciones"
            />
          </div>
          @if (boxAccounts().length > 0) {
            @if (box() === 'chats' && hasMultipleChannels()) {
              <div class="channel-tabs" role="group" aria-label="Canal">
                @for (c of channelTabs(); track c.key) {
                  <button
                    class="channel-tab"
                    [class.active]="channel() === c.key"
                    (click)="setChannel(c.key)"
                    [title]="c.total + ' conversación(es)'"
                  >
                    {{ c.label }}
                    @if (c.unread > 0) {
                      <span class="tab-badge">{{ c.unread }}</span>
                    }
                  </button>
                }
              </div>
            }

            <select
              class="select account-select"
              [ngModel]="accountId()"
              (ngModelChange)="setAccount($event)"
              aria-label="Cuenta"
            >
              <option value="">
                Todas las cuentas{{ channelLabel() }} ({{ totalForChannel() }})
              </option>
              @for (g of accountGroups(); track g.channel) {
                <optgroup [label]="g.label">
                  @for (a of g.accounts; track a._id) {
                    <option [value]="a._id">
                      {{ a.label }}{{ a.detail ? ' · ' + a.detail : '' }}
                      ({{ a.total }}{{ a.unread ? ', ' + a.unread + ' sin leer' : '' }}){{ a.active ? '' : ' — inactiva' }}
                    </option>
                  }
                </optgroup>
              }
            </select>
          }
          <app-inbox-filters [(status)]="filter" [counts]="assignmentCounts()" [(agentId)]="agentFilter" [(tags)]="tagFilter" [(blocked)]="blockedFilter" [(campaign)]="campaignFilter"
            (serverChange)="onServerFilterChange()" />
          @if (selecting()) {
            <div class="select-bar" role="toolbar" aria-label="Acciones con las conversaciones seleccionadas">
              <button type="button" class="btn btn-sm btn-ghost" (click)="togglePickAll()">
                <lucide-icon [img]="allPicked() ? SquareCheck : Square" [size]="15" [strokeWidth]="2.3"></lucide-icon>
                {{ picked().size }} {{ picked().size === 1 ? 'seleccionada' : 'seleccionadas' }}
              </button>
              <div class="select-actions">
                <button type="button" class="btn btn-sm btn-danger" (click)="deletePicked()" [disabled]="picked().size === 0">
                  <lucide-icon [img]="Trash2" [size]="14" [strokeWidth]="2.4"></lucide-icon> Eliminar
                </button>
                <button type="button" class="btn btn-sm btn-secondary" (click)="deleteAndBlockPicked()" [disabled]="picked().size === 0">
                  <lucide-icon [img]="ShieldBan" [size]="14" [strokeWidth]="2.4"></lucide-icon> Eliminar y bloquear
                </button>
                <button type="button" class="btn-icon btn-ghost" (click)="cancelSelecting()" aria-label="Cancelar selección" title="Cancelar">
                  <lucide-icon [img]="X" [size]="17" [strokeWidth]="2.4"></lucide-icon>
                </button>
              </div>
            </div>
          }
        </div>

        <div class="list-scroll">
          @if (loadingList()) {
            <div class="list-empty">Cargando conversaciones…</div>
          } @else if (visibleConversations().length === 0) {
            <div class="list-empty">
              <lucide-icon [img]="MessagesSquare" [size]="32" [strokeWidth]="1.6"></lucide-icon>
              @if (box() === 'email') {
                <p>No hay correos todavía.</p>
                <span>Los correos que lleguen a tus buzones conectados aparecerán aquí.</span>
              } @else {
                <p>No hay conversaciones todavía.</p>
                <span>Cuando alguien escriba a tu WhatsApp aparecerá aquí.</span>
              }
            </div>
          } @else {
            @for (c of visibleConversations(); track c._id) {
              <button
                class="chat-item"
                [class.active]="!selecting() && selectedId() === c._id"
                [class.picked]="selecting() && isPicked(c)"
                [attr.aria-pressed]="selecting() ? isPicked(c) : null"
                (click)="selecting() ? togglePick(c) : openConversation(c)"
              >
                @if (selecting()) {
                  <span class="pick-box" aria-hidden="true">
                    <lucide-icon [img]="isPicked(c) ? SquareCheck : Square" [size]="20" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                }
                <div class="avatar" [attr.data-channel]="c.channel">
                  @if (c.contactAvatar && !avatarRoto().has(c._id)) {
                    <img class="avatar-img" [src]="c.contactAvatar" [alt]="displayName(c)"
                      loading="lazy" (error)="marcarAvatarRoto(c._id)" />
                  } @else {
                    {{ initials(c) }}
                  }
                  <span class="channel-dot">
                    @if (c.channel === 'instagram') {
                      <lucide-icon [img]="Instagram" [size]="10" [strokeWidth]="2.6"></lucide-icon>
                    } @else if (c.channel === 'email') {
                      <lucide-icon [img]="Mail" [size]="10" [strokeWidth]="2.6"></lucide-icon>
                    } @else if (c.channel === 'messenger') {
                      <lucide-icon [img]="Facebook" [size]="10" [strokeWidth]="2.6"></lucide-icon>
                    } @else if (c.channel === 'web') {
                      <lucide-icon [img]="Globe" [size]="10" [strokeWidth]="2.6"></lucide-icon>
                    } @else {
                      <lucide-icon [img]="Phone" [size]="10" [strokeWidth]="2.6"></lucide-icon>
                    }
                  </span>
                </div>
                <div class="chat-item-body">
                  <div class="chat-item-top">
                    <span class="chat-name">{{ displayName(c) }}</span>
                    <span class="chat-time">{{ shortTime(c.lastMessageAt) }}</span>
                  </div>
                  @if (c.channel === 'email' && c.emailSubject) {
                    <span class="chat-subject" [class.unread-subject]="c.unreadCount > 0">{{ c.emailSubject }}</span>
                  }
                  @if (boxAccounts().length > 1 && accountName(c)) {
                    <span class="chat-account">{{ accountName(c) }}</span>
                  }
                  <div class="chat-item-bottom">
                    @if (c.match && search().trim()) {
                      <span class="chat-preview chat-match" [title]="c.match.snippet">
                        <lucide-icon [img]="Search" [size]="13" [strokeWidth]="2.4"></lucide-icon>
                        @for (p of matchParts(c.match.snippet); track $index) {
                          @if (p.hit) { <mark>{{ p.text }}</mark> } @else { {{ p.text }} }
                        }
                      </span>
                    } @else {
                      <span class="chat-preview">
                        @if (c.lastMessageDirection === 'out') { <span class="you">Tú:</span> }
                        {{ c.lastMessagePreview || 'Sin mensajes' }}
                      </span>
                    }
                    @if (c.unreadCount > 0) {
                      <span class="unread">{{ c.unreadCount > 99 ? '99+' : c.unreadCount }}</span>
                    }
                  </div>
                  <div class="chat-item-tags">
                    @if (c.autoReply) {
                      <span class="tag tag-ai">
                        <lucide-icon [img]="Bot" [size]="11" [strokeWidth]="2.4"></lucide-icon> Agente IA
                      </span>
                    } @else if (isMine(c)) {
                      <span class="tag tag-manual">
                        <lucide-icon [img]="UserCheck" [size]="11" [strokeWidth]="2.4"></lucide-icon> Tú
                      </span>
                    } @else if (c.takenOverBy) {
                      <span class="tag tag-owner" [title]="'Lo atiende ' + (c.takenOverByName || 'otra persona')">
                        <lucide-icon [img]="UserRound" [size]="11" [strokeWidth]="2.4"></lucide-icon> {{ c.takenOverByName || 'Otro vendedor' }}
                      </span>
                    } @else {
                      <span class="tag tag-queue">
                        <lucide-icon [img]="Hand" [size]="11" [strokeWidth]="2.4"></lucide-icon> Sin asignar
                      </span>
                    }
                    @if (c.campaign) {
                      <span class="tag tag-campaign" [title]="(c.campaign.kind === 'ad' ? 'Vino del anuncio ' : c.campaign.kind === 'link' ? 'Vino del link ' : 'Vino de la campaña ') + c.campaign.name">
                        <lucide-icon [img]="Megaphone" [size]="11" [strokeWidth]="2.4"></lucide-icon> {{ c.campaign.name }}
                      </span>
                    }
                    @if (c.escalated && !c.takenOverBy) {
                      <span class="tag tag-handoff">
                        <lucide-icon [img]="PhoneForwarded" [size]="11" [strokeWidth]="2.4"></lucide-icon> Derivado
                      </span>
                    }
                    @if (c.status === 'closed') { <span class="tag tag-closed">Cerrado</span> }
                    @if (c.blocked) {
                      <span class="tag tag-blocked">
                        <lucide-icon [img]="ShieldBan" [size]="11" [strokeWidth]="2.6"></lucide-icon>
                        Bloqueado
                      </span>
                    } @else if (c.doNotContact) {
                      <span class="tag tag-blocked">
                        <lucide-icon [img]="BanIcon" [size]="11" [strokeWidth]="2.6"></lucide-icon>
                        No contactar
                      </span>
                    }
                    @for (t of (c.tags ?? []).slice(0, 2); track t) {
                      <span class="tag tag-crm">{{ t }}</span>
                    }
                    @if ((c.tags?.length ?? 0) > 2) {
                      <span class="tag tag-crm">+{{ c.tags!.length - 2 }}</span>
                    }
                  </div>
                </div>
              </button>
            }
          }
        </div>
      </aside>

      <!-- ══ Hilo ══ -->
      <section class="thread"
        (dragover)="onDragOver($event)" (dragleave)="onDragLeave($event)" (drop)="onDrop($event)">
        @if (dragOver()) {
          <div class="drop-zone">
            <lucide-icon [img]="ImageIcon" [size]="34" [strokeWidth]="2"></lucide-icon>
            <span>Suelta aquí para enviar</span>
          </div>
        }
        @if (!selected()) {
          <div class="thread-empty">
            <lucide-icon [img]="MessagesSquare" [size]="44" [strokeWidth]="1.4"></lucide-icon>
            <h2>Tu bandeja de entrada</h2>
            <p>Elige una conversación para leerla y responder. Por defecto contesta tu agente IA; puedes tomar el control cuando quieras.</p>
          </div>
        } @else {
          <header class="thread-head">
            <button class="btn-icon btn-ghost back-btn" (click)="closeThread()" aria-label="Volver">
              <lucide-icon [img]="ArrowLeft" [size]="20" [strokeWidth]="2.2"></lucide-icon>
            </button>
            <div class="avatar" [attr.data-channel]="selected()!.channel">
              @if (selected()!.contactAvatar && !avatarRoto().has(selected()!._id)) {
                <img class="avatar-img" [src]="selected()!.contactAvatar" [alt]="displayName(selected()!)"
                  (error)="marcarAvatarRoto(selected()!._id)" />
              } @else {
                {{ initials(selected()!) }}
              }
            </div>
            <div class="thread-who">
              <span class="thread-name">{{ displayName(selected()!) }}</span>
              <span class="thread-sub">
                {{ contactHandle(selected()!) }}
                @if (accountName(selected()!)) { <span class="thread-account">· vía {{ accountName(selected()!) }}</span> }
                @if (typing()) { <em class="typing">· el agente está escribiendo…</em> }
              </span>
            </div>

            <div class="thread-actions">
              <label class="ai-switch" [class.on]="selected()!.autoReply" [title]="selected()!.autoReply ? 'El agente IA responde automáticamente' : 'Respondes tú manualmente'">
                <input
                  type="checkbox"
                  [checked]="selected()!.autoReply"
                  (change)="toggleAutoReply($event)"
                  aria-label="Respuesta automática del agente"
                />
                <span class="ai-track"><span class="ai-knob"></span></span>
                <span class="ai-label">
                  <lucide-icon [img]="selected()!.autoReply ? Bot : UserRound" [size]="14" [strokeWidth]="2.4"></lucide-icon>
                  {{ selected()!.autoReply ? 'Agente IA' : 'Manual' }}
                </span>
              </label>
              @if (!selected()!.autoReply) {
                <button class="owner-chip" [class.mine]="isMine(selected()!)" [class.free]="!selected()!.takenOverBy"
                  (click)="openAssign()" title="Quién atiende este chat: tomar, transferir o liberar">
                  <lucide-icon [img]="selected()!.takenOverBy ? UserCheck : Hand" [size]="14" [strokeWidth]="2.4"></lucide-icon>
                  <span>{{ ownerLabel(selected()!) }}</span>
                </button>
              }
              @if (selected()!.campaign; as camp) {
                <span class="tag tag-campaign" [title]="(camp.kind === 'ad' ? 'Vino del anuncio ' : camp.kind === 'link' ? 'Vino del link ' : 'Vino de la campaña ') + camp.name">
                  <lucide-icon [img]="Megaphone" [size]="12" [strokeWidth]="2.4"></lucide-icon> {{ camp.name }}
                </span>
              }
              @if (selected()!.channel === 'whatsapp' && calls.available() && !selected()!.blocked) {
                <button class="btn btn-sm btn-secondary" (click)="callContact()" title="Llamar por WhatsApp"
                  [attr.aria-label]="'Llamar a ' + (selected()!.contactName || selected()!.contact)">
                  <lucide-icon [img]="Phone" [size]="14" [strokeWidth]="2.5"></lucide-icon>
                  <span>Llamar</span>
                </button>
              }
              <button class="btn btn-sm btn-secondary" (click)="openClassify()" title="Clasificar y enviar a seguimiento">
                <lucide-icon [img]="Tag" [size]="14" [strokeWidth]="2.5"></lucide-icon>
                <span>Clasificar</span>
              </button>
              @if (selected()!.customerId) {
                <button class="saved-chip" (click)="openContactModal()" title="Ver y editar el contacto guardado">
                  <lucide-icon [img]="ContactRound" [size]="13" [strokeWidth]="2.5"></lucide-icon>
                  Contacto guardado
                </button>
              } @else {
                <button class="btn btn-sm btn-secondary" (click)="openContactModal()">
                  <lucide-icon [img]="UserPlus" [size]="14" [strokeWidth]="2.5"></lucide-icon>
                  Guardar contacto
                </button>
              }
              <button class="btn-icon btn-ghost" (click)="toggleStatus()" [title]="selected()!.status === 'closed' ? 'Reabrir chat' : 'Cerrar chat'" aria-label="Cambiar estado">
                <lucide-icon [img]="selected()!.status === 'closed' ? RefreshCw : Check" [size]="18" [strokeWidth]="2.2"></lucide-icon>
              </button>
              <button class="btn-icon btn-ghost" [class.danger]="!selected()!.blocked" (click)="toggleBlock()"
                [title]="selected()!.blocked ? 'Desbloquear contacto' : 'Bloquear contacto'"
                [attr.aria-label]="selected()!.blocked ? 'Desbloquear contacto' : 'Bloquear contacto'">
                <lucide-icon [img]="selected()!.blocked ? ShieldCheck : ShieldBan" [size]="18" [strokeWidth]="2.2"></lucide-icon>
              </button>
              @if (canDelete()) {
                <button class="btn-icon btn-ghost danger" (click)="deleteConversation()" title="Eliminar conversación (va a la papelera)" aria-label="Eliminar conversación">
                  <lucide-icon [img]="Trash2" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                </button>
              }
            </div>

            <!-- En el móvil no caben cinco controles: van a una hoja de acciones. -->
            <button class="btn-icon btn-ghost thread-more" (click)="threadMenu.set(true)" aria-label="Acciones del chat">
              <lucide-icon [img]="MoreVertical" [size]="20" [strokeWidth]="2.2"></lucide-icon>
            </button>
          </header>

          @if (threadMenu()) {
            <div class="overlay sheet-overlay" (click)="threadMenu.set(false)">
              <div class="bottom-sheet" (click)="$event.stopPropagation()">
                <div class="sheet-grip" aria-hidden="true"></div>
                <span class="sheet-title">{{ displayName(selected()!) }}</span>

                <label class="sheet-row" [class.on]="selected()!.autoReply">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="selected()!.autoReply ? Bot : UserRound" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">
                    {{ selected()!.autoReply ? 'Responde el agente IA' : 'Respondes tú' }}
                    <small>{{ selected()!.autoReply ? 'Tócalo para tomar el control' : 'Tócalo para devolvérselo al agente' }}</small>
                  </span>
                  <input
                    type="checkbox"
                    [checked]="selected()!.autoReply"
                    (change)="toggleAutoReply($event)"
                    aria-label="Respuesta automática del agente"
                  />
                  <span class="ai-track"><span class="ai-knob"></span></span>
                </label>

                <button class="sheet-row" (click)="threadMenu.set(false); openAssign()">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="Users" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">
                    Asignación
                    <small>{{ selected()!.autoReply ? 'Lo atiende el agente IA' : ownerLabel(selected()!) }}</small>
                  </span>
                </button>

                <button class="sheet-row" (click)="threadMenu.set(false); openAction('call')">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="CalendarPlus" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">
                    Agendar llamada
                    <small>Con Google Meet o Teams si están conectados</small>
                  </span>
                </button>

                <button class="sheet-row" (click)="threadMenu.set(false); openAction('pending')">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="ListChecks" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">
                    Pendientes del chat
                    <small>Tareas y envíos programados</small>
                  </span>
                </button>

                <button class="sheet-row" (click)="threadMenu.set(false); openClassify()">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="Tag" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">
                    Clasificar
                    <small>Etiquetas y envío a seguimiento</small>
                  </span>
                </button>

                <button class="sheet-row" (click)="threadMenu.set(false); openContactModal()">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="selected()!.customerId ? ContactRound : UserPlus" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">{{ selected()!.customerId ? 'Ver contacto guardado' : 'Guardar contacto' }}</span>
                </button>

                <button class="sheet-row" (click)="threadMenu.set(false); toggleStatus()">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="selected()!.status === 'closed' ? RefreshCw : Check" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">{{ selected()!.status === 'closed' ? 'Reabrir conversación' : 'Cerrar conversación' }}</span>
                </button>

                <button class="sheet-row" [class.danger]="!selected()!.blocked" (click)="threadMenu.set(false); toggleBlock()">
                  <span class="sheet-row-icon">
                    <lucide-icon [img]="selected()!.blocked ? ShieldCheck : ShieldBan" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                  </span>
                  <span class="sheet-row-text">
                    {{ selected()!.blocked ? 'Desbloquear contacto' : 'Bloquear contacto' }}
                    <small>{{ selected()!.blocked ? 'Vuelve a recibir sus mensajes' : 'Deja de recibir sus mensajes' }}</small>
                  </span>
                </button>

                @if (canDelete()) {
                  <button class="sheet-row danger" (click)="threadMenu.set(false); deleteConversation()">
                    <span class="sheet-row-icon">
                      <lucide-icon [img]="Trash2" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                    </span>
                    <span class="sheet-row-text">
                      Eliminar conversación
                      <small>Va a la papelera 30 días</small>
                    </span>
                  </button>
                  <button class="sheet-row danger" (click)="threadMenu.set(false); deleteAndBlockCurrent()">
                    <span class="sheet-row-icon">
                      <lucide-icon [img]="ShieldBan" [size]="18" [strokeWidth]="2.2"></lucide-icon>
                    </span>
                    <span class="sheet-row-text">
                      Eliminar y bloquear
                      <small>Para spam: no vuelve a escribirte</small>
                    </span>
                  </button>
                }
              </div>
            </div>
          }

          @if (selected()!.channel === 'email' && selected()!.emailSubject) {
            <div class="subject-bar">
              <lucide-icon [img]="Mail" [size]="15" [strokeWidth]="2.3"></lucide-icon>
              <span>{{ selected()!.emailSubject }}</span>
            </div>
          }

          @if (selected()!.blocked) {
            <div class="blocked-banner">
              <lucide-icon [img]="ShieldBan" [size]="15" [strokeWidth]="2.4"></lucide-icon>
              <span>
                Contacto bloqueado{{ selected()!.blockedReason ? ' (' + selected()!.blockedReason + ')' : '' }}:
                sus mensajes nuevos no llegan a la bandeja y no se le puede escribir.
                @if (selected()!.channel === 'whatsapp' && !selected()!.blockedOnChannel) {
                  No quedó bloqueado en WhatsApp: puede seguir escribiendo al número.
                }
              </span>
            </div>
          } @else if (selected()!.doNotContact) {
            <div class="blocked-banner">
              <lucide-icon [img]="BanIcon" [size]="15" [strokeWidth]="2.4"></lucide-icon>
              <span>
                Pidió no recibir comunicaciones: queda fuera de las campañas y el agente IA
                no le responde. Puedes escribirle a mano si hace falta.
              </span>
            </div>
          }

          @if (!selected()!.autoReply && !selected()!.takenOverBy) {
            <div class="handoff-banner">
              <lucide-icon [img]="selected()!.escalated ? PhoneForwarded : Hand" [size]="14" [strokeWidth]="2.4"></lucide-icon>
              <span>
                @if (selected()!.escalated) {
                  El agente IA derivó este chat a una persona{{ selected()!.escalationReason ? ': ' + selected()!.escalationReason : '' }}.
                  @if (selected()!.escalationNotifiedTo?.length) {
                    Se avisó a: {{ notifiedList(selected()!) }}.
                  } @else {
                    No se pudo avisar a nadie.
                  }
                } @else {
                  Nadie atiende este chat y el agente IA está apagado.
                }
                Tómalo para responder: el resto del equipo lo verá como tuyo.
              </span>
              <button class="btn btn-sm btn-primary banner-btn" [disabled]="assigning()" (click)="take()">Tomar conversación</button>
            </div>
          } @else if (isMine(selected()!)) {
            <div class="manual-banner">
              <lucide-icon [img]="UserCheck" [size]="14" [strokeWidth]="2.4"></lucide-icon>
              <span>Atiendes tú este chat. El agente IA no responde hasta que se lo devuelvas.</span>
              <button class="btn btn-sm btn-ghost banner-btn" (click)="openAssign()">Transferir o liberar</button>
            </div>
          } @else if (selected()!.takenOverBy) {
            <div class="owner-banner">
              <lucide-icon [img]="UserRound" [size]="14" [strokeWidth]="2.4"></lucide-icon>
              <span>
                Lo atiende <strong>{{ selected()!.takenOverByName || 'otro vendedor' }}</strong>{{ selected()!.takenOverAt ? ' desde ' + sinceLabel(selected()!.takenOverAt!) : '' }}.
                Puedes leer la conversación, pero solo esa persona puede responder.
              </span>
              @if (supervisor()) {
                <button class="btn btn-sm btn-secondary banner-btn" (click)="openAssign()">Reasignar</button>
              }
            </div>
          }

          <div class="messages" #scroller (scroll)="onScroll()">
            @if (loadingOlder()) { <div class="older-hint">Cargando mensajes anteriores…</div> }
            @if (loadingMessages()) {
              <div class="older-hint">Cargando conversación…</div>
            }
            @for (group of groupedMessages(); track group.day) {
              <div class="day-sep"><span>{{ group.day }}</span></div>
              @for (m of group.items; track m._id) {
                @if (m.author === 'system') {
                  <div class="system-note">
                    <lucide-icon [img]="PhoneForwarded" [size]="13" [strokeWidth]="2.4"></lucide-icon>
                    <span><app-rich-text [text]="m.text" /></span>
                  </div>
                } @else {
                <div class="row" [class.out]="m.direction === 'out'" [class.search-hit]="hitId() === m._id" [id]="'msg-' + m._id">
                  <div class="bubble" [attr.data-author]="m.author" [class.failed]="m.status === 'failed'" [class.email]="isEmail()"
                    (appLongPress)="openMsgMenu(m)">
                    @if (!isEmail()) {
                      <button class="reply-btn" (click)="replyTo.set(m)" title="Responder" aria-label="Responder a este mensaje">
                        <lucide-icon [img]="Reply" [size]="14" [strokeWidth]="2.4"></lucide-icon>
                      </button>
                    }

                    @if (isEmail() && m.subject && subjectChanged(m)) {
                      <span class="bubble-subject">{{ m.subject }}</span>
                    }

                    @if (quoted(m); as q) {
                      <button class="quote" (click)="scrollToMessage(q._id)" [attr.aria-label]="'Ir al mensaje citado'">
                        <span class="quote-who">{{ q.direction === 'out' ? 'Tú' : (selected()?.contactName || 'Cliente') }}</span>
                        <span class="quote-text">{{ preview(q) }}</span>
                      </button>
                    }

                    @if (m.author === 'agent') {
                      <span class="by-agent"><lucide-icon [img]="Bot" [size]="11" [strokeWidth]="2.4"></lucide-icon> Agente IA</span>
                    }
                    @if (m.apiAccessName) {
                      <span class="by-agent by-api"><lucide-icon [img]="Plug" [size]="11" [strokeWidth]="2.4"></lucide-icon> API · {{ m.apiAccessName }}</span>
                    }
                    @if (m.template) {
                      <span class="by-agent by-api"><lucide-icon [img]="FileText" [size]="11" [strokeWidth]="2.4"></lucide-icon> Plantilla · {{ m.template.name }}</span>
                    }

                    @if (m.mediaUnavailable && !m.mediaUrl) {
                      <em class="unsupported">{{ mediaUnavailableLabel(m) }}</em>
                    } @else {
                    @switch (m.type) {
                      @case ('image') {
                        <img class="media-img" [src]="m.mediaUrl" alt="Imagen recibida" loading="lazy" (click)="lightbox.set(m.mediaUrl ?? null)" />
                      }
                      @case ('sticker') {
                        <img class="media-sticker" [src]="m.mediaUrl" alt="Sticker" loading="lazy" />
                      }
                      @case ('video') {
                        <video class="media-video" [src]="m.mediaUrl" controls preload="metadata"></video>
                      }
                      @case ('voice') {
                        <div class="media-audio voice">
                          <lucide-icon [img]="Mic" [size]="16" [strokeWidth]="2.4"></lucide-icon>
                          <audio [src]="m.mediaUrl" controls preload="metadata"></audio>
                        </div>
                      }
                      @case ('audio') {
                        <div class="media-audio">
                          <audio [src]="m.mediaUrl" controls preload="metadata"></audio>
                        </div>
                      }
                      @case ('document') {
                        <a class="media-doc" [href]="m.mediaUrl" target="_blank" rel="noopener">
                          <span class="doc-icon"><lucide-icon [img]="FileText" [size]="18" [strokeWidth]="2.2"></lucide-icon></span>
                          <span class="doc-meta">
                            <strong>{{ m.filename || 'Documento' }}</strong>
                            <small>{{ formatSize(m.size) }}</small>
                          </span>
                          <lucide-icon [img]="Download" [size]="16" [strokeWidth]="2.2"></lucide-icon>
                        </a>
                      }
                      @case ('location') {
                        <a class="media-loc" [href]="mapsUrl(m)" target="_blank" rel="noopener">
                          <lucide-icon [img]="MapPin" [size]="16" [strokeWidth]="2.4"></lucide-icon>
                          <span>{{ m.locationName || 'Ubicación compartida' }}</span>
                        </a>
                      }
                      @case ('unsupported') {
                        <em class="unsupported">{{ unsupportedLabel(m) }}</em>
                      }
                    }
                    }

                    @if (m.context; as ctx) {
                      <div class="msg-context">
                        @if (ctx.kind === 'story_reply' && ctx.url && !brokenStory().has(m._id)) {
                          <img class="msg-story" [src]="ctx.url" alt="Historia a la que respondió" loading="lazy" (error)="markStoryBroken(m._id)" />
                        }
                        <span class="msg-context-label">
                          <lucide-icon [img]="ctx.kind === 'share' ? Link2 : Sparkles" [size]="12" [strokeWidth]="2.4" aria-hidden="true"></lucide-icon>
                          {{ ctx.kind === 'story_reply' ? (brokenStory().has(m._id) || !ctx.url ? 'Respondió a tu historia (ya no está disponible)' : 'Respondió a tu historia')
                            : ctx.kind === 'story_mention' ? 'Te mencionó en su historia' : 'Compartió una publicación' }}
                        </span>
                        @if (ctx.kind === 'share' && ctx.url) {
                          <a class="msg-context-link" [href]="ctx.url" target="_blank" rel="noopener noreferrer">Ver publicación</a>
                        }
                      </div>
                    }

                    @if (m.card; as card) {
                      <div class="msg-card">
                        <strong>{{ card.title }}</strong>
                        @if (card.subtitle) { <span>{{ card.subtitle }}</span> }
                        @if (card.url) { <a class="msg-context-link" [href]="card.url" target="_blank" rel="noopener noreferrer">Ver producto</a> }
                      </div>
                    }

                    @if (m.text && m.type !== 'location' && m.text !== m.card?.title) {
                      <p class="bubble-text"><app-rich-text [text]="m.text" /></p>
                    }

                    @if (m.options?.length) {
                      <div class="msg-options" aria-label="Opciones enviadas">
                        @for (o of m.options; track $index) {
                          <span class="msg-option">{{ o }}</span>
                        }
                      </div>
                    }

                    @if (m.transcript) {
                      <div class="transcript">
                        <span class="transcript-head">
                          <lucide-icon [img]="Sparkles" [size]="11" [strokeWidth]="2.4"></lucide-icon>
                          {{ transcriptLabel(m.type) }}
                        </span>
                        <p><app-rich-text [text]="m.transcript" /></p>
                      </div>
                    }

                    @if (m.reaction) {
                      <span class="msg-reaction" role="img" [attr.aria-label]="'Reacción del cliente: ' + m.reaction">{{ m.reaction }}</span>
                    }
                    <span class="meta">
                      {{ shortTime(m.at) }}
                      @if (m.direction === 'out') {
                        @switch (m.status) {
                          @case ('queued')  { <lucide-icon [img]="WifiOff" [size]="12" [strokeWidth]="2.4" aria-label="Sin conexión"></lucide-icon> }
                          @case ('pending') { <lucide-icon [img]="Clock" [size]="12" [strokeWidth]="2.4"></lucide-icon> }
                          @case ('sent')    { <lucide-icon [img]="Check" [size]="13" [strokeWidth]="2.6"></lucide-icon> }
                          @case ('delivered') { <lucide-icon [img]="CheckCheck" [size]="13" [strokeWidth]="2.6"></lucide-icon> }
                          @case ('read')    { <lucide-icon class="read" [img]="ReadIcon" [size]="13" [strokeWidth]="2.6"></lucide-icon> }
                          @case ('failed')  { <lucide-icon class="err" [img]="AlertCircle" [size]="13" [strokeWidth]="2.4"></lucide-icon> }
                        }
                      }
                    </span>
                    @if (m.status === 'queued') {
                      <span class="queued-text">Sin conexión · se enviará al volver la red</span>
                    }
                    @if (m.status === 'failed' && (m.error || canRetry(m))) {
                      <span class="err-text">No se pudo enviar
                        @if (canRetry(m)) {
                          <button type="button" class="retry-btn" (click)="retryMessage(m)" [disabled]="retrying().has(m._id)">
                            <lucide-icon [img]="RefreshCw" [size]="12" [strokeWidth]="2.4"></lucide-icon> Reintentar
                          </button>
                          @if (isLocal(m)) {
                            <button type="button" class="retry-btn" (click)="discardMessage(m)">
                              <lucide-icon [img]="Trash2" [size]="12" [strokeWidth]="2.4"></lucide-icon> Descartar
                            </button>
                          }
                        }
                      </span>
                    }
                  </div>
                </div>
                }
              }
            }
          </div>

          <!-- ══ Composer ══ -->
          @if (selected()!.blocked) {
          <footer class="composer composer-blocked">
            <lucide-icon [img]="ShieldBan" [size]="16" [strokeWidth]="2.4"></lucide-icon>
            <span>No puedes escribir a un contacto bloqueado.</span>
            <button class="btn btn-sm btn-secondary" (click)="toggleBlock()">Desbloquear</button>
          </footer>
          } @else if (ownedByOther(selected()!)) {
          <footer class="composer composer-blocked composer-readonly">
            <lucide-icon [img]="UserRound" [size]="16" [strokeWidth]="2.4"></lucide-icon>
            <span>Solo {{ selected()!.takenOverByName || 'quien lo atiende' }} puede responder este chat.</span>
            @if (supervisor()) {
              <button class="btn btn-sm btn-secondary" [disabled]="assigning()" (click)="take(true)">Tomarlo yo</button>
            }
          </footer>
          } @else if (!chatWindow().open) {
          <footer class="composer composer-blocked composer-window" role="status">
            <lucide-icon [img]="Clock" [size]="16" [strokeWidth]="2.4"></lucide-icon>
            @if (isMetaDm()) {
              <span>Pasaron más de 24 h desde el último mensaje del cliente: {{ channelName() }} no permite escribirle hasta que vuelva a escribir. Cuando responda, podrás contestarle normal.</span>
            } @else {
              <span>Pasaron más de 24 h desde el último mensaje del cliente: WhatsApp solo permite enviarle una plantilla aprobada. Cuando responda, podrás escribirle normal.</span>
              <button class="btn btn-sm btn-primary" (click)="templateOpen.set(true)">Enviar plantilla</button>
            }
          </footer>
          } @else {
          <footer class="composer">
            <app-inbox-actions #qa [conv]="selected()!" [draft]="draft()" [subject]="subject()"
              [attachment]="attachment()" (scheduledDraft)="onScheduledDraft()" />
            @if (attachment(); as att) {
              <div class="attach-preview">
                @if (att.type === 'image') {
                  <img [src]="att.url" alt="Adjunto" />
                } @else {
                  <span class="attach-icon"><lucide-icon [img]="attachIcon(att.type)" [size]="18" [strokeWidth]="2.2"></lucide-icon></span>
                }
                <span class="attach-name">{{ att.filename }}</span>
                <button class="btn-icon btn-ghost" (click)="clearAttachment()" aria-label="Quitar adjunto">
                  <lucide-icon [img]="X" [size]="16" [strokeWidth]="2.4"></lucide-icon>
                </button>
              </div>
            }

            @if (recording()) {
              <div class="recording-bar">
                <span class="rec-dot"></span>
                Grabando nota de voz · {{ formatSeconds(recordingSeconds()) }}
                @if (manosLibres()) {
                  <button class="btn btn-sm btn-secondary" (click)="cancelRecording()">Cancelar</button>
                  <button class="btn btn-sm btn-primary" (click)="stopRecording()">
                    <lucide-icon [img]="Square" [size]="14" [strokeWidth]="2.4"></lucide-icon> Enviar
                  </button>
                } @else {
                  <span class="rec-hint">Suelta para enviar</span>
                }
              </div>
            }

            @if (emojiOpen()) {
              <div class="emoji-pop">
                @for (e of emojis; track e) {
                  <button type="button" class="emoji" (click)="addEmoji(e)">{{ e }}</button>
                }
              </div>
            }

            @if (replyTo(); as r) {
              <div class="reply-bar">
                <div class="reply-bar-body">
                  <span class="reply-bar-who">
                    Respondiendo a {{ r.direction === 'out' ? 'ti' : (selected()?.contactName || 'el cliente') }}
                  </span>
                  <span class="reply-bar-text">{{ preview(r) }}</span>
                </div>
                <button class="btn-icon btn-ghost" (click)="replyTo.set(null)" aria-label="Cancelar respuesta">
                  <lucide-icon [img]="X" [size]="16" [strokeWidth]="2.5"></lucide-icon>
                </button>
              </div>
            }

            @if (isEmail()) {
              <input class="input subject-input" [ngModel]="subject()" (ngModelChange)="subject.set($event)"
                placeholder="Asunto" aria-label="Asunto del correo" maxlength="250" />
            }

            @if (chatWindow().applies) {
              <div class="window-hint" [class.window-soon]="chatWindow().msLeft < 2 * 3600000">
                <lucide-icon [img]="Clock" [size]="12" [strokeWidth]="2.4"></lucide-icon>
                Puedes escribir libremente {{ windowLeft() }} más
                @if (!isMetaDm()) {
                  <button type="button" class="window-tpl" (click)="templateOpen.set(true)">Enviar plantilla</button>
                }
              </div>
            }
            <div class="composer-row">
              <div class="attach-wrap">
                <button class="btn-icon btn-ghost" (click)="attachOpen.set(!attachOpen())" title="Adjuntar" aria-label="Adjuntar archivo">
                  <lucide-icon [img]="Paperclip" [size]="20" [strokeWidth]="2.2"></lucide-icon>
                </button>
                @if (attachOpen()) {
                  <div class="attach-menu">
                    <button (click)="pick('media')">
                      <lucide-icon [img]="ImageIcon" [size]="16" [strokeWidth]="2.2"></lucide-icon> Foto o video
                    </button>
                    <button (click)="pick('doc')">
                      <lucide-icon [img]="FileText" [size]="16" [strokeWidth]="2.2"></lucide-icon> Documento
                    </button>
                    <button (click)="pick('audio')">
                      <lucide-icon [img]="Video" [size]="16" [strokeWidth]="2.2"></lucide-icon> Audio
                    </button>
                  </div>
                }
              </div>

              @if (!isEmail()) {
                <button class="btn-icon btn-ghost emoji-btn" (click)="emojiOpen.set(!emojiOpen())" title="Emojis" aria-label="Emojis">
                  <lucide-icon [img]="Smile" [size]="20" [strokeWidth]="2.2"></lucide-icon>
                </button>
              }

              <textarea
                #composerInput
                class="textarea composer-input"
                rows="1"
                [placeholder]="composerPlaceholder()"
                [ngModel]="draft()"
                (ngModelChange)="onDraftChange($event)"
                (keydown)="onKeydown($event)"
                aria-label="Mensaje"
              ></textarea>

              @if (draft().trim() || attachment() || isEmail()) {
                <button class="btn-icon send" (click)="send()" [disabled]="uploading() || (!draft().trim() && !attachment())" aria-label="Enviar">
                  <lucide-icon [img]="Send" [size]="19" [strokeWidth]="2.4"></lucide-icon>
                </button>
              } @else {
                <button
                  class="btn-icon send mic-btn"
                  [class.rec]="recording()"
                  (pointerdown)="onMicDown($event)"
                  (pointerup)="onMicUp()"
                  (pointercancel)="onMicCancel()"
                  (contextmenu)="$event.preventDefault()"
                  title="Mantén pulsado para grabar"
                  aria-label="Grabar nota de voz: mantén pulsado para grabar, toca para manos libres"
                >
                  <lucide-icon [img]="Mic" [size]="19" [strokeWidth]="2.4"></lucide-icon>
                </button>
              }
            </div>

            @if (uploading()) { <div class="upload-hint">Subiendo archivo…</div> }

            <input #mediaInput type="file" hidden accept="image/*,video/*" (change)="onFile($event)" />
            <input #docInput type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" (change)="onFile($event)" />
            <input #audioInput type="file" hidden accept="audio/*" (change)="onFile($event)" />
          </footer>
          }
        }
      </section>
    </div>

    <!-- ══ Plantilla de WhatsApp (HU27) ══ -->
    @if (templateOpen() && selected(); as c) {
      <app-wa-template-picker [conversationId]="c._id" [contactName]="c.contactName"
        (closed)="templateOpen.set(false)" (sent)="onTemplateSent($event)" />
    }

    <!-- ══ Correo nuevo ══ -->
    @if (composeOpen()) {
      <app-email-compose [accounts]="emailAccounts()" [preferredId]="accountId()"
        (closed)="composeOpen.set(false)" (sent)="onComposed($event)" />
    }

    <!-- ══ Clasificar: etiquetas y envío al embudo ══ -->
    @if (classifyOpen()) {
      <div class="overlay sheet-overlay" (click)="closeClassify()" role="dialog" aria-modal="true">
        <div class="bottom-sheet classify-sheet" (click)="$event.stopPropagation()">
          <div class="sheet-grip" aria-hidden="true"></div>
          <span class="sheet-title">Clasificar a {{ displayName(selected()!) }}</span>

          <div class="cls-body">
            <span class="cls-label">Etiquetas</span>
            <div class="cls-tags">
              @for (t of tagOptions(); track t) {
                <button
                  class="cls-tag"
                  [class.on]="draftTags().includes(t)"
                  (click)="toggleTag(t)"
                >
                  @if (draftTags().includes(t)) {
                    <lucide-icon [img]="Check" [size]="13" [strokeWidth]="3"></lucide-icon>
                  }
                  {{ t }}
                </button>
              }
              @if (tagOptions().length === 0) {
                <span class="cls-empty">Escribe la primera etiqueta abajo.</span>
              }
            </div>
            <div class="cls-new">
              <input
                class="input"
                [(ngModel)]="newTag"
                placeholder="Nueva etiqueta"
                maxlength="40"
                (keydown.enter)="addTag()"
                aria-label="Nueva etiqueta"
              />
              <button class="btn btn-sm btn-secondary" [disabled]="!newTag.trim()" (click)="addTag()">
                Añadir
              </button>
            </div>

            <span class="cls-label">Seguimiento</span>
            @if (openLead(); as lead) {
              <div class="cls-lead">
                <div class="cls-lead-info">
                  <strong>{{ lead.title }}</strong>
                  <span class="cls-lead-stage">{{ stageLabel(lead.stage) }}</span>
                </div>
                <button class="btn btn-sm btn-ghost" (click)="goToLeads()">
                  <lucide-icon [img]="Target" [size]="14" [strokeWidth]="2.5"></lucide-icon>
                  Ver
                </button>
              </div>
            } @else {
              <p class="cls-hint">Crea la oportunidad enlazada a este chat para no perderle el rastro.</p>
              <div class="cls-stage">
                <select class="select" [(ngModel)]="pipelineStage" aria-label="Etapa del embudo">
                  @for (st of stages(); track st) {
                    <option [value]="st">{{ stageLabel(st) }}</option>
                  }
                </select>
                <button class="btn btn-primary" [disabled]="savingClassify()" (click)="sendToPipeline()">
                  <lucide-icon [img]="Target" [size]="15" [strokeWidth]="2.5"></lucide-icon>
                  Enviar a seguimiento
                </button>
              </div>
            }
            <button class="btn btn-secondary cls-sale" [disabled]="savingClassify()" (click)="openSale()">
              <lucide-icon [img]="CircleDollarSign" [size]="15" [strokeWidth]="2.5"></lucide-icon>
              Marcar como venta
            </button>

            <span class="cls-label">Comunicaciones</span>
            <label class="cls-block" [class.on]="blockedContact()">
              <span class="cls-block-icon">
                <lucide-icon [img]="BanIcon" [size]="18" [strokeWidth]="2.2"></lucide-icon>
              </span>
              <span class="cls-block-text">
                No contactar
                <small>
                  {{ blockedContact()
                    ? 'Fuera de campañas y sin respuestas automáticas.'
                    : 'Márcalo si pidió dejar de recibir mensajes.' }}
                </small>
              </span>
              <input
                type="checkbox"
                [checked]="blockedContact()"
                [disabled]="savingBlock()"
                (change)="toggleDoNotContact($event)"
                aria-label="No contactar"
              />
              <span class="ai-track"><span class="ai-knob"></span></span>
            </label>
          </div>

          <div class="cls-actions">
            <button class="btn btn-secondary" (click)="closeClassify()">Cancelar</button>
            <button class="btn btn-primary" [disabled]="savingClassify()" (click)="saveTags()">
              {{ savingClassify() ? 'Guardando…' : 'Guardar etiquetas' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- ══ Vista previa de imagen pegada / arrastrada (como WhatsApp) ══ -->
    @if (mediaPreview(); as pv) {
      <div class="overlay" (click)="closeMediaPreview()" role="dialog" aria-modal="true">
        <div class="card preview-modal" (click)="$event.stopPropagation()">
          <div class="pv-head">
            <h2>Enviar imagen</h2>
            <button class="btn-icon btn-ghost" (click)="closeMediaPreview()" aria-label="Cancelar">
              <lucide-icon [img]="X" [size]="18" [strokeWidth]="2.4"></lucide-icon>
            </button>
          </div>
          <div class="pv-img">
            <img [src]="pv.src" [alt]="pv.filename" />
            @if (uploading()) { <span class="pv-uploading">Subiendo…</span> }
          </div>
          <div class="pv-foot">
            <input #captionInput class="input" placeholder="Añade un comentario…" maxlength="1024"
              [ngModel]="draft()" (ngModelChange)="draft.set($event)"
              (keydown.enter)="$event.preventDefault(); send()" (keydown.escape)="closeMediaPreview()"
              aria-label="Comentario de la imagen" />
            <button class="btn-icon send" (click)="send()" [disabled]="uploading() || !attachment()" aria-label="Enviar imagen">
              <lucide-icon [img]="Send" [size]="19" [strokeWidth]="2.4"></lucide-icon>
            </button>
          </div>
        </div>
      </div>
    }

    @if (lightbox(); as url) {
      <div class="overlay" (click)="lightbox.set(null)">
        <img class="lightbox-img" [src]="url" alt="Imagen ampliada" (click)="$event.stopPropagation()" />
      </div>
    }

    <!-- ══ Venta desde el chat (HU110) ══ -->
    @if (saleOpen() && selected(); as c) {
      <app-sale-dialog
        [name]="displayName(c)"
        [initialCurrency]="openLead()?.currency"
        [busy]="savingSale()"
        (confirmed)="confirmSale($event)"
        (cancelled)="closeSale()" />
    }

    <!-- ══ Asignación del chat ══ -->
    @if (assignOpen() && selected(); as c) {
      <div class="overlay" (click)="assignOpen.set(false)" (keydown.escape)="assignOpen.set(false)" role="dialog" aria-modal="true" aria-labelledby="assign-title">
        <div class="contact-modal card" (click)="$event.stopPropagation()">
          <div class="cm-head">
            <div>
              <h2 id="assign-title">Asignación</h2>
              <p class="cm-sub">
                @if (c.autoReply) { Lo atiende el agente IA. }
                @else if (isMine(c)) { Lo atiendes tú. }
                @else if (c.takenOverBy) { Lo atiende {{ c.takenOverByName || 'otro vendedor' }}. }
                @else { Nadie lo atiende todavía. }
              </p>
            </div>
            <button class="btn-icon btn-ghost" (click)="assignOpen.set(false)" aria-label="Cerrar">
              <lucide-icon [img]="X" [size]="20" [strokeWidth]="2.4"></lucide-icon>
            </button>
          </div>

          <div class="cm-body">
            @if (canManage(c)) {
              <span class="cm-label">{{ c.takenOverBy ? 'Transferir a' : 'Asignar a' }}</span>
              <div class="team-list">
                @for (m of team(); track m._id) {
                  <button type="button" class="team-row" [class.current]="m._id === c.takenOverBy"
                    [disabled]="assigning() || m._id === c.takenOverBy" (click)="assignTo(m)">
                    <span class="team-avatar">{{ m.name.charAt(0).toUpperCase() }}</span>
                    <span class="team-name">{{ m.name }}{{ m._id === me() ? ' (tú)' : '' }}</span>
                    @if (m._id === c.takenOverBy) { <span class="team-now">Lo atiende</span> }
                  </button>
                } @empty {
                  <p class="cls-hint">No hay más personas con acceso a la bandeja.</p>
                }
              </div>
            } @else {
              <p class="cls-hint">Solo {{ c.takenOverByName || 'quien lo atiende' }} o un supervisor pueden cambiar la asignación.</p>
            }
          </div>

          <div class="cm-actions assign-actions">
            @if (canManage(c) && c.takenOverBy) {
              <button class="btn btn-secondary" [disabled]="assigning()" (click)="release()">
                <lucide-icon [img]="UserMinus" [size]="15" [strokeWidth]="2.4"></lucide-icon> Liberar
              </button>
            }
            @if (canManage(c) && !c.autoReply) {
              <button class="btn btn-secondary" [disabled]="assigning()" (click)="returnToAi()">
                <lucide-icon [img]="Bot" [size]="15" [strokeWidth]="2.4"></lucide-icon> Devolver al agente IA
              </button>
            }
            @if (!isMine(c) && (!c.takenOverBy || supervisor())) {
              <button class="btn btn-primary" [disabled]="assigning()" (click)="take(!!c.takenOverBy)">
                <lucide-icon [img]="UserCheck" [size]="15" [strokeWidth]="2.4"></lucide-icon> Tomarlo yo
              </button>
            }
          </div>
        </div>
      </div>
    }

    <!-- ══ Guardar contacto en el CRM ══ -->
    @if (contactModal()) {
      <div class="overlay" (click)="closeContactModal()" role="dialog" aria-modal="true">
        <div class="contact-modal card" (click)="$event.stopPropagation()">
          <div class="cm-head">
            <div>
              <h2>{{ selected()?.customerId ? 'Contacto guardado' : 'Guardar contacto' }}</h2>
              <p class="cm-sub">Se guarda en Clientes y queda vinculado a esta conversación.</p>
            </div>
            <button class="btn-icon btn-ghost" (click)="closeContactModal()" aria-label="Cerrar">
              <lucide-icon [img]="X" [size]="20" [strokeWidth]="2.4"></lucide-icon>
            </button>
          </div>

          <div class="cm-body">
            <div class="cm-field">
              <label class="cm-label">Nombre *</label>
              <input class="input" [(ngModel)]="contactForm.name" placeholder="Nombre del cliente" />
            </div>
            <div class="cm-row">
              <div class="cm-field">
                <label class="cm-label">Teléfono</label>
                <input class="input" [(ngModel)]="contactForm.phone" placeholder="51999888777" />
              </div>
              <div class="cm-field">
                <label class="cm-label">Email</label>
                <input class="input" [(ngModel)]="contactForm.email" placeholder="cliente@correo.com" />
              </div>
            </div>
            <div class="cm-field">
              <label class="cm-label">Etiquetas</label>
              <input class="input" [(ngModel)]="contactForm.tags" placeholder="VIP, corporativo (separadas por comas)" />
            </div>
            <div class="cm-field">
              <label class="cm-label">Notas</label>
              <textarea class="textarea" [(ngModel)]="contactForm.notes" rows="2" placeholder="Lo que convenga recordar de este cliente…"></textarea>
            </div>

            @if (!selected()?.customerId) {
              <label class="cm-check">
                <input type="checkbox" [(ngModel)]="contactForm.createLead" />
                <span>
                  <strong>Crear oportunidad de seguimiento</strong>
                  <small>Aparece en el embudo para no perderle el rastro.</small>
                </span>
              </label>
              @if (contactForm.createLead) {
                <div class="cm-field">
                  <label class="cm-label">Título de la oportunidad</label>
                  <input class="input" [(ngModel)]="contactForm.leadTitle" placeholder="Seguimiento del cliente" />
                </div>
              }
            }

            @if (crmLeads().length > 0) {
              <div class="cm-leads">
                <span class="cm-label">Oportunidades de este cliente</span>
                @for (l of crmLeads(); track l._id) {
                  <div class="cm-lead">
                    <strong>{{ l.title }}</strong>
                    <span class="cm-lead-stage">{{ stageLabel(l.stage) }}</span>
                  </div>
                }
                <button class="btn btn-sm btn-ghost" (click)="goToLeads()">
                  <lucide-icon [img]="Target" [size]="14" [strokeWidth]="2.5"></lucide-icon> Ver en Seguimiento
                </button>
              </div>
            }

            @if (selected()?.customerId; as customerId) {
              <div class="cm-field">
                <span class="cm-label">Atención y bitácora</span>
                <app-contact-care [customerId]="customerId" [ownerRef]="crmOwner()"
                  [conversationId]="selected()!._id" (ownerChanged)="crmOwner.set($event)" />
              </div>
              <app-store-orders [customerId]="customerId" />
            }
          </div>

          <div class="cm-actions">
            <button class="btn btn-secondary" (click)="closeContactModal()">Cancelar</button>
            <button class="btn btn-primary" [disabled]="savingContact()" (click)="saveContact()">
              {{ savingContact() ? 'Guardando…' : (selected()?.customerId ? 'Actualizar contacto' : 'Guardar contacto') }}
            </button>
          </div>
        </div>
      </div>
    }
    @if (msgMenu(); as mm) {
      <div class="msg-menu-overlay" (click)="msgMenu.set(null)">
        <div class="msg-menu" role="dialog" aria-modal="true" aria-label="Acciones del mensaje" (click)="$event.stopPropagation()">
          <span class="msg-menu-grip" aria-hidden="true"></span>
          @if (mm.text) { <p class="msg-menu-preview">{{ mm.text }}</p> }
          @if (!isEmail()) {
            <button type="button" class="btn btn-secondary" (click)="replyTo.set(mm); msgMenu.set(null)">
              <lucide-icon [img]="Reply" [size]="18"></lucide-icon> Responder
            </button>
          }
          @if (mm.text) {
            <button type="button" class="btn btn-secondary" (click)="copyMsg(mm)">
              <lucide-icon [img]="Copy" [size]="18"></lucide-icon> Copiar texto
            </button>
          }
          <button type="button" class="btn btn-ghost" (click)="msgMenu.set(null)">Cancelar</button>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; height: 100%; }

    .inbox {
      display: grid;
      grid-template-columns: 360px 1fr;
      height: 100%;
      background: var(--color-white);
    }

    /*
     * min-width: 0 en los dos items NO es decorativo: sin él un item de grid
     * usa min-width: auto y se niega a encoger por debajo del ancho mínimo de
     * su contenido. Con una cuenta de nombre largo o una URL sin espacios, el
     * panel se estiraba a ~690px dentro de una pantalla de 360 y la bandeja
     * salía con scroll horizontal, cortada por la derecha.
     */
    .chat-list, .thread { min-width: 0; }

    /* ── Lista ── */
    .chat-list {
      display: flex;
      flex-direction: column;
      min-height: 0;
      border-right: 1px solid var(--color-border);
      background: var(--color-white);
    }

    .list-head {
      padding: 20px 20px 12px;
      border-bottom: 1px solid var(--color-border);
      display: flex;
      flex-direction: column;
      gap: 12px;
      flex-shrink: 0;
    }

    .list-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .list-title-actions { display: flex; align-items: center; gap: 6px; }

    /* Chats | Correos: dos bandejas en la misma vista. */
    .box-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px;
      border-radius: var(--radius-pill); background: var(--color-bg-app); border: 1px solid var(--color-border); }
    .box-tab { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-width: 0;
      padding: 9px 12px; border: none; background: none; cursor: pointer; border-radius: var(--radius-pill);
      font: 600 13.5px var(--font-base); color: var(--color-text-muted); transition: all var(--transition-fast); }
    .box-tab:hover { color: var(--color-text-main); }
    .box-tab.active { background: var(--color-brand); color: var(--color-white); box-shadow: var(--shadow-brand); }
    .box-tab.active .tab-badge { background: var(--color-white); color: var(--color-brand); }
    .list-title h1 {
      font-family: var(--font-heading);
      font-size: 20px;
      font-weight: 600;
      margin: 0;
      color: var(--color-text-main);
    }

    .search-wrap { position: relative; }
    .search-icon {
      position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
      color: var(--color-text-muted); pointer-events: none;
    }
    .search-input { padding-left: 40px; width: 100%; }

    /* Un <select> reclama el ancho de su opción más larga ("Restaurante Bar
       Maya Miraflores · +51 999 111 222 (12 sin leer)"). Se le pone tope. */
    .account-select { width: 100%; min-width: 0; max-width: 100%; }


    .channel-tabs { display: flex; gap: 4px; padding: 3px; border-radius: var(--radius-pill);
      background: var(--color-bg-app); border: 1px solid var(--color-border); min-width: 0;
      overflow-x: auto; scrollbar-width: none; }
    .channel-tabs::-webkit-scrollbar { display: none; }
    .channel-tab { flex: 1 0 auto; display: inline-flex; align-items: center; justify-content: center;
      gap: 5px; padding: 6px 12px; border: none; background: none; cursor: pointer;
      border-radius: var(--radius-pill); font-size: 12.5px; font-weight: 600;
      color: var(--color-text-muted); transition: all .18s; white-space: nowrap; }
    .channel-tab:hover { color: var(--color-text-main); }
    @media (max-width: 768px), (pointer: coarse) {
      .channel-tabs { overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
      .channel-tabs::-webkit-scrollbar { display: none; }
      .channel-tab { flex: 0 0 auto; min-height: 40px; max-width: 160px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; }
    }
    .channel-tab.active { background: var(--color-white); color: var(--color-brand);
      box-shadow: var(--shadow-sm); }
    .tab-badge { background: var(--color-brand); color: #fff; border-radius: var(--radius-pill);
      font-size: 10px; font-weight: 700; padding: 1px 6px; min-width: 16px; }

    .list-scroll { flex: 1; overflow-y: auto; min-height: 0; }

    .list-empty {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 8px; padding: 60px 24px; text-align: center; color: var(--color-text-muted);
      font-size: 13px;
    }
    .list-empty p { margin: 0; font-weight: 600; color: var(--color-text-main); }
    .list-empty span { font-size: 12px; }

    .chat-item {
      display: flex; gap: 12px; width: 100%;
      padding: 14px 20px;
      border: none; border-bottom: 1px solid var(--color-bg-light);
      background: transparent; cursor: pointer; text-align: left;
      transition: background var(--transition-fast);
    }
    .chat-item:hover { background: var(--color-bg-light); }
    .chat-item.active { background: var(--color-brand-light); }

    .avatar {
      position: relative;
      width: 46px; height: 46px; min-width: 46px;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-weight: 700; font-size: 15px;
      background: linear-gradient(135deg, #6366F1, #8B5CF6);
      color: var(--color-white);
    }
    .avatar[data-channel="instagram"] { background: linear-gradient(135deg, #F58529, #DD2A7B); }
    .avatar[data-channel="messenger"] { background: linear-gradient(135deg, #0866FF, #A033FF); }
    .avatar[data-channel="web"] { background: var(--color-brand); }
    /* La foto tapa el degradado; si no carga, queda el degradado y las
       iniciales detrás, así que nunca se ve un hueco. */
    .avatar-img {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      border-radius: 50%; object-fit: cover;
    }

    .channel-dot {
      position: absolute; right: -2px; bottom: -2px;
      width: 18px; height: 18px; border-radius: 50%;
      background: var(--color-white); color: var(--color-text-main);
      display: flex; align-items: center; justify-content: center;
      box-shadow: var(--shadow-sm);
    }

    .chat-item-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .chat-item-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .chat-name {
      font-weight: 600; font-size: 15.5px; color: var(--color-text-main);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .chat-time { font-size: 11px; color: var(--color-text-muted); flex-shrink: 0; }

    .chat-subject {
      display: block; font-size: 13px; color: var(--color-text-main);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 2px;
    }
    .chat-subject.unread-subject { font-weight: 700; }
    .avatar[data-channel="email"] { background: linear-gradient(135deg, #0EA5E9, #6366F1); }

    .chat-account {
      display: block; font-size: 12px; font-weight: 600; color: var(--color-text-muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 2px;
    }

    .chat-item-bottom { display: flex; align-items: center; gap: 8px; }
    .chat-preview {
      flex: 1; min-width: 0; font-size: 13.5px; color: var(--color-text-muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .chat-match { display: flex; align-items: center; gap: 4px; }
    .chat-match lucide-icon { flex-shrink: 0; color: var(--color-text-muted); }
    .chat-match mark, .search-hit mark { background: color-mix(in srgb, var(--color-warning) 30%, transparent); color: inherit; border-radius: 4px; padding: 0 2px; }
    .row.search-hit .bubble { box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-brand) 35%, transparent); transition: box-shadow 0.3s; }
    .chat-preview .you { color: var(--color-text-main); font-weight: 600; }

    .unread {
      background: var(--color-brand); color: var(--color-white);
      font-size: 11px; font-weight: 700;
      min-width: 20px; height: 20px; padding: 0 6px;
      border-radius: var(--radius-pill);
      display: flex; align-items: center; justify-content: center;
    }

    .chat-item-tags { display: flex; gap: 5px; margin-top: 2px; }
    .tag {
      display: inline-flex; align-items: center; gap: 3px;
      font-size: 10.5px; font-weight: 600;
      padding: 2px 8px; border-radius: var(--radius-pill);
    }
    .tag-ai { background: rgba(139, 92, 246, 0.12); color: var(--color-ai); }
    .tag-manual { background: rgba(16, 185, 129, 0.12); color: var(--color-success); }
    .tag-handoff { background: rgba(245, 158, 11, 0.14); color: #B45309; }
    .tag-owner { background: rgba(59, 130, 246, 0.12); color: #1D4ED8; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tag-queue { background: rgba(239, 68, 68, 0.12); color: var(--color-error); }
    .tag-campaign { background: var(--color-brand-light); color: var(--color-brand); max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .owner-chip {
      display: inline-flex; align-items: center; gap: 6px; max-width: 200px;
      padding: 6px 12px; border-radius: var(--radius-pill); border: 1px solid var(--color-border);
      background: var(--color-bg-light); color: var(--color-text); font-size: 12.5px; font-weight: 600;
      cursor: pointer; transition: background .15s ease;
    }
    .owner-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .owner-chip.mine { background: rgba(16,185,129,.12); border-color: rgba(16,185,129,.3); color: #047857; }
    .owner-chip.free { background: rgba(239,68,68,.08); border-color: rgba(239,68,68,.3); color: var(--color-error); }
    .owner-chip:hover { filter: brightness(.97); }
    .owner-banner {
      display: flex; align-items: center; gap: 8px;
      padding: 9px 24px;
      background: rgba(59, 130, 246, 0.08);
      color: #1E40AF;
      font-size: 12.5px; font-weight: 500; line-height: 1.5;
      border-bottom: 1px solid rgba(59, 130, 246, 0.18);
      flex-shrink: 0;
    }
    .owner-banner span, .manual-banner span, .handoff-banner span { flex: 1; min-width: 0; }
    .banner-btn { flex-shrink: 0; }
    .composer-readonly lucide-icon { color: #1D4ED8; }
    .composer-window { flex-wrap: wrap; }
    .composer-window lucide-icon { color: #B45309; }
    .window-hint {
      display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
      font-size: 11.5px; color: var(--color-text-muted); padding: 0 4px 6px;
    }
    .window-hint.window-soon { color: #B45309; font-weight: 600; }
    .window-tpl {
      border: 0; background: transparent; padding: 0; margin-left: auto;
      font: inherit; font-weight: 600; color: var(--color-brand); text-decoration: underline; cursor: pointer;
    }
    .window-tpl:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; border-radius: 4px; }
    .team-list { display: flex; flex-direction: column; gap: 6px; }
    .team-row {
      display: flex; align-items: center; gap: 10px; width: 100%;
      padding: 10px 12px; border-radius: var(--radius-md); border: 1px solid var(--color-border);
      background: var(--color-bg-white, #fff); cursor: pointer; text-align: left; font: inherit;
    }
    .team-row:hover:not(:disabled) { background: var(--color-bg-light); }
    .team-row:disabled { cursor: default; opacity: .75; }
    .team-row.current { border-color: rgba(16,185,129,.4); background: rgba(16,185,129,.06); }
    .team-avatar {
      width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
      display: grid; place-items: center; font-size: 13px; font-weight: 700;
      background: var(--color-brand-light); color: var(--color-brand);
    }
    .team-name { flex: 1; min-width: 0; font-size: 13.5px; font-weight: 600; }
    .team-now { font-size: 11px; font-weight: 600; color: var(--color-success); }
    .assign-actions { flex-wrap: wrap; }
    .tag-crm { background: var(--color-brand-light); color: var(--color-brand); }
    .tag-blocked { background: #FEF2F2; color: var(--color-error); }
    .tag-closed { background: var(--color-bg-light); color: var(--color-text-muted); }

    /* ── Hilo ── */
    .thread {
      position: relative;
      display: flex; flex-direction: column; min-height: 0; min-width: 0;
      background: var(--color-bg-light);
    }

    .thread-empty {
      flex: 1; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 10px;
      padding: 40px; text-align: center; color: var(--color-text-muted);
    }
    .thread-empty h2 {
      font-family: var(--font-heading); font-size: 19px; margin: 0; color: var(--color-text-main);
    }
    .thread-empty p { margin: 0; font-size: 13.5px; max-width: 420px; line-height: 1.6; }

    .thread-head {
      display: flex; align-items: center; gap: 12px; min-width: 0;
      padding: 14px 24px;
      background: var(--color-white);
      border-bottom: 1px solid var(--color-border);
      flex-shrink: 0;
    }
    .back-btn, .thread-more { display: none; }
    .thread-who { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .thread-name {
      font-weight: 600; font-size: 15px; color: var(--color-text-main);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .thread-sub {
      font-size: 12px; color: var(--color-text-muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    /* ── Hoja de acciones del chat (móvil) ──
       Las piezas comunes (.sheet-grip, .sheet-row*, la animación) viven en
       styles.scss: las comparten también el menú "Más" y las notificaciones. */
    /* ── Hoja de clasificación ── */
    .classify-sheet { gap: 0; max-height: 88dvh; }
    .cls-body { overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 4px 12px 8px; }
    .cls-label {
      font-size: 11.5px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--color-text-muted); margin-top: 6px;
    }
    .cls-tags { display: flex; flex-wrap: wrap; gap: 7px; }
    .cls-tag {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 8px 14px; min-height: 38px;
      border: 1px solid var(--color-border); background: var(--color-white);
      border-radius: var(--radius-pill);
      font-family: var(--font-base); font-size: 13.5px; font-weight: 600;
      color: var(--color-text-muted); cursor: pointer;
      transition: all var(--transition-fast);
    }
    .cls-tag.on {
      background: var(--color-brand-light); border-color: transparent;
      color: var(--color-brand);
    }
    .cls-empty { font-size: 13px; color: var(--color-text-muted); }
    .cls-block {
      display: flex; align-items: center; gap: 14px;
      padding: 12px 14px; border-radius: var(--radius-md);
      background: var(--color-bg-light); cursor: pointer; position: relative;
    }
    .cls-block.on { background: #FEF2F2; }
    .cls-block-icon {
      display: flex; align-items: center; justify-content: center;
      width: 38px; height: 38px; flex-shrink: 0; border-radius: 50%;
      background: var(--color-white); color: var(--color-text-muted);
    }
    .cls-block.on .cls-block-icon { color: var(--color-error); }
    .cls-block-text {
      flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px;
      font-size: 14px; font-weight: 600;
    }
    .cls-block-text small { font-size: 11.5px; font-weight: 500; color: var(--color-text-muted); }
    .cls-block input[type='checkbox'] { position: absolute; opacity: 0; width: 0; height: 0; }
    .cls-block.on .ai-track { background: var(--color-error); }
    .cls-block.on .ai-knob { transform: translateX(14px); }

    .blocked-banner {
      display: flex; align-items: flex-start; gap: 9px;
      margin: 0 20px 10px; padding: 10px 14px;
      background: #FEF2F2; border: 1px solid #FCA5A5;
      border-radius: var(--radius-md);
      font-size: 12.5px; line-height: 1.5; color: var(--color-error);
    }
    .blocked-banner lucide-icon { flex-shrink: 0; margin-top: 1px; }
    .composer-blocked {
      display: flex; align-items: center; gap: 10px;
      font-size: 13px; color: var(--color-text-muted);
    }
    .composer-blocked span { flex: 1; min-width: 0; }
    .composer-blocked lucide-icon { flex-shrink: 0; color: var(--color-error); }
    .cls-new { display: flex; gap: 8px; align-items: center; }
    .cls-new .input { flex: 1; min-width: 0; }
    .cls-new .btn { flex-shrink: 0; }
    .cls-hint { margin: 0; font-size: 13px; color: var(--color-text-muted); line-height: 1.5; }
    .cls-stage { display: flex; gap: 8px; align-items: center; }
    .cls-stage .select { flex: 1; min-width: 0; }
    .cls-stage .btn { flex-shrink: 0; gap: 6px; }
    .cls-sale { gap: 6px; align-self: flex-start; margin-top: 8px; }
    .cls-lead {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 12px 14px; border-radius: var(--radius-md);
      background: var(--color-bg-light);
    }
    .cls-lead-info { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .cls-lead-info strong {
      font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .cls-lead-stage { font-size: 11.5px; font-weight: 600; color: var(--color-text-muted); }
    .cls-actions {
      display: flex; gap: 10px; padding: 12px 12px 0;
      border-top: 1px solid var(--color-border); margin-top: 8px;
    }
    .cls-actions .btn { flex: 1; }

    @media (max-width: 640px) {
      /* En el teléfono los botones de la hoja son objetivos táctiles. */
      .cls-actions .btn, .cls-stage .btn { min-height: 46px; }
      .cls-stage { flex-direction: column; align-items: stretch; }
      .cls-stage .btn { width: 100%; justify-content: center; }
    }

    .overlay.sheet-overlay { align-items: flex-end; }

    /* Menú "más opciones" de la lista */
    .lm-wrap { position: relative; }
    .lm-backdrop { position: fixed; inset: 0; z-index: 40; }
    .lm-pop {
      position: absolute; right: 0; top: calc(100% + 6px); z-index: 41;
      min-width: 220px; padding: 6px; display: flex; flex-direction: column;
      background: var(--color-white); border: 1px solid var(--color-border);
      border-radius: var(--radius-md); box-shadow: var(--shadow-lg);
      animation: fadeInUp var(--transition-spring);
    }
    .lm-pop button {
      display: flex; align-items: center; gap: 10px; width: 100%;
      padding: 10px 12px; border: none; background: none; border-radius: 12px;
      font: inherit; font-size: 14px; color: var(--color-text-main); cursor: pointer; text-align: left;
    }
    .lm-pop button:hover, .lm-pop button:focus-visible { background: var(--color-bg-light); outline: none; }

    /* Selección múltiple */
    .select-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
      margin-top: 10px; padding: 8px 10px; border-radius: var(--radius-md);
      background: var(--color-brand-light);
    }
    .select-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .pick-box { display: flex; align-items: center; color: var(--color-text-muted); flex-shrink: 0; }
    .chat-item.picked { background: var(--color-brand-light); }
    .chat-item.picked .pick-box { color: var(--color-brand); }
    /* El interruptor reutiliza el pill del escritorio, pero su estado
       "encendido" cuelga de .sheet-row.on, no de .ai-switch.on. */
    .sheet-row.on .ai-track { background: var(--color-ai); }
    .sheet-row.on .ai-knob { transform: translateX(14px); }

    .typing { color: var(--color-ai); font-style: normal; }

    .thread-actions { display: flex; align-items: center; gap: 8px; }

    .ai-switch {
      display: inline-flex; align-items: center; gap: 8px;
      cursor: pointer; user-select: none;
      padding: 6px 14px 6px 8px;
      border-radius: var(--radius-pill);
      border: 1px solid var(--color-border);
      background: var(--color-white);
      transition: all var(--transition-fast);
    }
    .ai-switch input { position: absolute; opacity: 0; width: 0; height: 0; }
    .ai-track {
      width: 34px; height: 20px; border-radius: var(--radius-pill);
      background: var(--color-success); position: relative;
      transition: background var(--transition-fast);
      flex-shrink: 0;
    }
    .ai-knob {
      position: absolute; top: 2px; left: 2px;
      width: 16px; height: 16px; border-radius: 50%;
      background: var(--color-white);
      transition: transform var(--transition-fast);
      box-shadow: var(--shadow-sm);
    }
    .ai-switch.on .ai-track { background: var(--color-ai); }
    .ai-switch.on .ai-knob { transform: translateX(14px); }
    .ai-label {
      display: inline-flex; align-items: center; gap: 5px;
      font-size: 12.5px; font-weight: 600; color: var(--color-text-main);
      white-space: nowrap;
    }
    .ai-switch.on { border-color: rgba(139, 92, 246, 0.4); }
    .ai-switch.on .ai-label { color: var(--color-ai); }

    .btn-icon.danger:hover { color: var(--color-error); }

    .handoff-banner {
      display: flex; align-items: flex-start; gap: 8px;
      padding: 9px 24px;
      background: rgba(245, 158, 11, 0.10);
      color: #92400E;
      font-size: 12.5px; font-weight: 500; line-height: 1.5;
      border-bottom: 1px solid rgba(245, 158, 11, 0.22);
    }
    .handoff-banner lucide-icon { flex-shrink: 0; margin-top: 2px; }

    .system-note {
      display: flex; align-items: center; gap: 6px;
      align-self: center; max-width: min(560px, 86%);
      margin: 4px auto;
      padding: 7px 14px;
      background: rgba(245, 158, 11, 0.12);
      color: #92400E;
      border-radius: var(--radius-pill);
      font-size: 11.5px; font-weight: 500; line-height: 1.45; text-align: center;
    }
    .system-note lucide-icon { flex-shrink: 0; }

    .manual-banner {
      display: flex; align-items: center; gap: 8px;
      padding: 9px 24px;
      background: rgba(16, 185, 129, 0.08);
      color: #047857;
      font-size: 12.5px; font-weight: 500;
      border-bottom: 1px solid rgba(16, 185, 129, 0.18);
      flex-shrink: 0;
    }

    /* ── Mensajes ── */
    .messages {
      flex: 1; overflow-y: auto; min-height: 0;
      padding: 20px 24px 8px;
      display: flex; flex-direction: column; gap: 3px;
    }

    .older-hint {
      align-self: center; font-size: 12px; color: var(--color-text-muted);
      padding: 8px 0;
    }

    .day-sep { display: flex; justify-content: center; margin: 14px 0 8px; }
    .day-sep span {
      background: var(--color-white); color: var(--color-text-muted);
      font-size: 11px; font-weight: 600;
      padding: 4px 12px; border-radius: var(--radius-pill);
      box-shadow: var(--shadow-sm);
    }

    .row { display: flex; }
    .row.out { justify-content: flex-end; }

    .bubble {
      position: relative;
      max-width: min(560px, 74%);
      background: var(--color-white);
      border-radius: 18px 18px 18px 6px;
      padding: 9px 13px 6px;
      box-shadow: var(--shadow-sm);
      display: flex; flex-direction: column; gap: 5px;
      animation: bubbleIn 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .row.out .bubble {
      background: #DCF7E3;
      border-radius: 18px 18px 6px 18px;
    }
    .bubble[data-author="agent"] { background: #F1EBFF; }
    /* Un correo se lee como una carta, no como un globo de chat. */
    .bubble.email { max-width: min(680px, 86%); border-radius: var(--radius-md); padding: 12px 16px 8px; }
    .bubble-subject { font: 600 13.5px var(--font-heading); color: var(--color-text-main);
      padding-bottom: 6px; border-bottom: 1px solid var(--color-border); overflow-wrap: anywhere; }

    .subject-bar { display: flex; align-items: center; gap: 8px; padding: 10px 20px;
      background: var(--color-white); border-bottom: 1px solid var(--color-border);
      font: 600 14px var(--font-heading); color: var(--color-text-main); min-width: 0; }
    .subject-bar span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .subject-bar lucide-icon { color: var(--color-text-muted); flex-shrink: 0; }
    .subject-input { width: 100%; box-sizing: border-box; margin-bottom: 8px; }

    .bubble.failed { background: #FEE2E2; }

    /* ── Responder a un mensaje ── */
    .reply-btn {
      position: absolute; top: 4px; right: 4px;
      width: 26px; height: 26px; border-radius: 50%;
      border: none; background: rgba(255,255,255,0.92); color: var(--color-text-muted);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; opacity: 0; transition: opacity var(--transition-fast);
      box-shadow: var(--shadow-sm);
    }
    .bubble:hover .reply-btn { opacity: 1; }
    .reply-btn:hover { color: var(--color-brand); }
    /* En táctil no hay hover: el botón se queda visible y algo más tenue. */
    @media (hover: none) {
      .reply-btn { opacity: 0.55; width: 32px; height: 32px; }
      /* La pulsación larga abre Responder/Copiar: sin selección de texto del sistema. */
      .bubble { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    }

    /* Menú de un mensaje (pulsación larga, HU38) */
    .msg-menu-overlay { position: fixed; inset: 0; z-index: 120; background: rgba(15,23,42,0.45); display: flex; align-items: flex-end; justify-content: center; }
    .msg-menu { width: 100%; max-width: 480px; background: var(--color-white); border-radius: 24px 24px 0 0; box-shadow: var(--shadow-lg);
      padding: 12px 16px calc(16px + var(--safe-bottom, 0px)); box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; }
    .msg-menu-grip { align-self: center; width: 40px; height: 4px; border-radius: 4px; background: var(--color-border); margin-bottom: 4px; }
    .msg-menu-preview { margin: 0 4px 4px; font-size: 13px; color: var(--color-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .msg-menu .btn { min-height: 48px; justify-content: flex-start; gap: 10px; font-size: 15px; }

    /* Contexto de Instagram/Messenger y reacción del cliente (HU119). */
    .msg-context { display: flex; flex-direction: column; gap: 6px; padding: 6px 8px; border-radius: 12px; background: var(--color-bg-light); }
    .msg-story { width: 96px; max-height: 170px; object-fit: cover; border-radius: 10px; }
    .msg-context-label { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: var(--color-text-muted); }
    .msg-context-link { font-size: 12px; font-weight: 600; color: var(--color-primary); }
    .msg-card { display: flex; flex-direction: column; gap: 2px; font-size: 13px; padding: 4px 2px; }
    .msg-card span { color: var(--color-text-muted); }
    .msg-reaction { position: absolute; bottom: -12px; right: 10px; font-size: 14px; line-height: 1; background: var(--color-white); border-radius: 9999px; padding: 3px 5px; box-shadow: var(--shadow-sm); }
    .row:has(.msg-reaction) { margin-bottom: 10px; }
    .quote {
      display: flex; flex-direction: column; gap: 1px; width: 100%;
      text-align: left; border: none; cursor: pointer;
      background: rgba(0,0,0,0.05);
      border-left: 3px solid var(--color-brand);
      border-radius: 7px; padding: 5px 9px; margin-bottom: 2px;
      font-family: inherit;
    }
    .quote:hover { background: rgba(0,0,0,0.08); }
    .quote-who { font-size: 11.5px; font-weight: 700; color: var(--color-brand); }
    .quote-text {
      font-size: 12.5px; color: var(--color-text-muted); line-height: 1.35;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }

    /* Resalta un instante el mensaje al que se salta desde una cita. */
    .row.highlight .bubble {
      animation: destacar 1.6s ease;
    }
    @keyframes destacar {
      0%, 70% { box-shadow: 0 0 0 3px var(--color-brand-light), var(--shadow-md); }
      100% { box-shadow: var(--shadow-sm); }
    }

    .reply-bar {
      display: flex; align-items: center; gap: 10px;
      padding: 8px 12px; margin-bottom: 8px;
      background: var(--color-bg-app);
      border-left: 3px solid var(--color-brand);
      border-radius: 8px;
    }
    .reply-bar-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
    .reply-bar-who { font-size: 11.5px; font-weight: 700; color: var(--color-brand); }
    .reply-bar-text {
      font-size: 13px; color: var(--color-text-muted);
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }

    @keyframes bubbleIn {
      from { opacity: 0; transform: translateY(6px); }
      to   { opacity: 1; transform: none; }
    }

    .by-api { color: var(--color-text-muted); text-transform: none; letter-spacing: 0; }
    .by-agent {
      display: inline-flex; align-items: center; gap: 4px;
      font-size: 10.5px; font-weight: 700; color: var(--color-ai);
      text-transform: uppercase; letter-spacing: 0.02em;
    }

    .bubble-text {
      margin: 0; font-size: 14px; line-height: 1.55;
      color: var(--color-text-main); white-space: pre-wrap;
      /* anywhere y no break-word: es lo que parte de verdad una URL larga
         sin espacios en todos los navegadores. */
      overflow-wrap: anywhere;
    }

    /* Lectura del adjunto: se distingue del mensaje del cliente porque no es
       suyo, la escribió la IA a partir del archivo. */
    /* Botones de respuesta o lista de WhatsApp que acompañan al mensaje. */
    .msg-options { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .msg-option {
      padding: 5px 12px; border-radius: var(--radius-pill);
      border: 1px solid var(--color-border); background: var(--color-bg-light);
      color: var(--color-brand); font-size: 12.5px; font-weight: 600;
    }

    .transcript {
      margin-top: 6px; padding: 7px 10px;
      background: rgba(0,0,0,0.04); border-radius: 10px;
      display: flex; flex-direction: column; gap: 2px;
    }
    .transcript-head {
      display: inline-flex; align-items: center; gap: 4px;
      font-size: 10.5px; font-weight: 700; color: var(--color-ai);
      text-transform: uppercase; letter-spacing: 0.02em;
    }
    .transcript p {
      margin: 0; font-size: 13px; line-height: 1.5;
      color: var(--color-text-muted); white-space: pre-wrap; overflow-wrap: anywhere;
    }

    .meta {
      display: flex; align-items: center; justify-content: flex-end; gap: 4px;
      font-size: 10.5px; color: var(--color-text-muted);
    }
    .meta .read { color: #2563EB; }
    .meta .err { color: var(--color-error); }
    .err-text { font-size: 11px; color: var(--color-error); font-weight: 600; display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .queued-text { font-size: 11px; color: var(--color-text-muted); font-weight: 600; }
    .retry-btn { display: inline-flex; align-items: center; gap: 4px; border: 0; background: transparent; padding: 2px 0;
      color: var(--color-error); font: inherit; text-decoration: underline; cursor: pointer; }
    .retry-btn:disabled { opacity: .5; cursor: default; }
    .retry-btn:focus-visible { outline: 2px solid var(--color-error); outline-offset: 2px; border-radius: 4px; }

    .media-img {
      max-width: 100%; width: 300px; border-radius: 14px;
      cursor: zoom-in; display: block;
    }
    .media-sticker { width: 130px; height: 130px; object-fit: contain; }
    .media-video { max-width: 100%; width: 320px; border-radius: 14px; display: block; }

    .media-audio { display: flex; align-items: center; gap: 8px; }
    .media-audio audio { height: 38px; max-width: 260px; }
    .media-audio.voice { color: var(--color-brand); }

    .media-doc {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 12px; border-radius: 14px;
      background: rgba(15, 23, 42, 0.04);
      text-decoration: none; color: var(--color-text-main);
      transition: background var(--transition-fast);
      max-width: 300px;
    }
    .media-doc:hover { background: rgba(15, 23, 42, 0.08); }
    .doc-icon {
      width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
      background: var(--color-brand-light); color: var(--color-brand);
      display: flex; align-items: center; justify-content: center;
    }
    .doc-meta { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .doc-meta strong {
      font-size: 13px; font-weight: 600;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .doc-meta small { font-size: 11px; color: var(--color-text-muted); }

    .media-loc {
      display: flex; align-items: center; gap: 8px;
      padding: 10px 12px; border-radius: 14px;
      background: rgba(15, 23, 42, 0.04);
      color: var(--color-text-main); text-decoration: none; font-size: 13px; font-weight: 500;
    }
    .unsupported { font-size: 13px; color: var(--color-text-muted); }

    /* ── Composer ── */
    .composer {
      position: relative;
      background: var(--color-white);
      border-top: 1px solid var(--color-border);
      padding: 12px 20px;
      flex-shrink: 0;
      display: flex; flex-direction: column; gap: 8px;
    }

    .composer-row { display: flex; align-items: flex-end; gap: 6px; }

    .composer-input {
      flex: 1;
      resize: none;
      max-height: 140px;
      min-height: 46px;
      padding-top: 12px; padding-bottom: 12px;
    }

    .btn-icon.send {
      width: 46px; height: 46px; min-width: 46px;
      border-radius: 50%;
      background: var(--color-brand); color: var(--color-white);
      border: none; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      box-shadow: var(--shadow-brand);
      transition: transform var(--transition-fast), background var(--transition-fast);
    }
    .btn-icon.send:hover:not(:disabled) { background: var(--color-brand-hover); transform: translateY(-1px); }
    .btn-icon.send:disabled { opacity: 0.5; cursor: not-allowed; }

    .attach-wrap { position: relative; }
    .attach-menu {
      position: absolute; bottom: calc(100% + 8px); left: 0;
      background: var(--color-white);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-lg);
      padding: 6px; min-width: 190px; z-index: 20;
      display: flex; flex-direction: column; gap: 2px;
    }
    .attach-menu button {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 12px; border: none; background: transparent;
      border-radius: var(--radius-sm); cursor: pointer;
      font-size: 13.5px; font-weight: 500; color: var(--color-text-main);
      text-align: left; width: 100%;
    }
    .attach-menu button:hover { background: var(--color-bg-light); }

    .attach-preview {
      display: flex; align-items: center; gap: 10px;
      padding: 8px 12px; border-radius: var(--radius-md);
      background: var(--color-bg-light);
    }
    .attach-preview img { width: 40px; height: 40px; object-fit: cover; border-radius: 10px; }
    .attach-icon {
      width: 40px; height: 40px; border-radius: 10px;
      background: var(--color-brand-light); color: var(--color-brand);
      display: flex; align-items: center; justify-content: center;
    }
    .attach-name {
      flex: 1; min-width: 0; font-size: 13px; font-weight: 500;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .recording-bar {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 14px; border-radius: var(--radius-md);
      background: var(--color-brand-light); color: var(--color-brand);
      font-size: 13px; font-weight: 600;
    }
    .recording-bar .btn { margin-left: auto; }
    .recording-bar .btn + .btn { margin-left: 0; }
    .rec-dot {
      width: 9px; height: 9px; border-radius: 50%; background: var(--color-error);
      animation: pulse 1.1s infinite;
    }
    .rec-hint { margin-left: auto; opacity: 0.75; font-weight: 500; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }

    /* Mantener pulsado sobre un elemento del WebView dispara el gesto nativo
       —selección, lupa, menú contextual— y el evento de puntero se pierde.
       Estas cuatro reglas son las que hacen que la pulsación larga llegue. */
    .mic-btn {
      touch-action: none;
      user-select: none; -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
      transition: transform 0.15s ease, background 0.15s ease;
    }
    .mic-btn.rec { transform: scale(1.15); background: var(--color-error); }

    .emoji-pop {
      display: flex; flex-wrap: wrap; gap: 2px;
      padding: 8px; border-radius: var(--radius-md);
      background: var(--color-bg-light);
    }
    .emoji {
      border: none; background: transparent; cursor: pointer;
      font-size: 20px; line-height: 1; padding: 6px; border-radius: 8px;
    }
    .emoji:hover { background: var(--color-white); }

    .upload-hint { font-size: 12px; color: var(--color-text-muted); }

    /* ── Lightbox ── */
    .overlay {
      position: fixed; inset: 0;
      background: rgba(15, 23, 42, 0.8);
      backdrop-filter: blur(3px);
      display: flex; align-items: center; justify-content: center;
      z-index: 100;
    }
    .saved-chip {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 12px; border: 1px solid rgba(16,185,129,.35);
      background: rgba(16,185,129,.10); color: #047857;
      border-radius: var(--radius-pill); font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all var(--transition-fast);
    }
    .saved-chip:hover { background: rgba(16,185,129,.18); }

    .contact-modal {
      width: calc(100% - 48px); max-width: 480px;
      max-height: calc(100vh - 80px); max-height: calc(100dvh - 80px);
      display: flex; flex-direction: column; padding: 0;
    }
    .cm-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 24px 28px 8px; }
    .cm-head h2 { margin: 0 0 3px; font-family: var(--font-heading); font-size: 19px; }
    .cm-sub { margin: 0; font-size: 12.5px; color: var(--color-text-muted); }
    .cm-body { flex: 1; overflow-y: auto; padding: 12px 28px 16px; display: flex; flex-direction: column; gap: 13px; }
    .cm-field { display: flex; flex-direction: column; gap: 6px; }
    .cm-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .cm-label { font-size: 12px; font-weight: 600; }
    .cm-check { display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; background: var(--color-bg-light); border-radius: var(--radius-md); cursor: pointer; }
    .cm-check span { display: flex; flex-direction: column; }
    .cm-check small { font-size: 11.5px; color: var(--color-text-muted); }
    .cm-leads { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; background: var(--color-bg-light); border-radius: var(--radius-md); }
    .cm-lead { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
    .cm-lead-stage { font-size: 11px; font-weight: 600; color: var(--color-text-muted); }
    .cm-actions { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 28px 24px; border-top: 1px solid var(--color-border); }
    @media (max-width: 520px) { .cm-row { grid-template-columns: 1fr; } }

    .drop-zone {
      position: absolute; inset: 12px; z-index: 30;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
      border: 2px dashed var(--color-brand); border-radius: var(--radius-lg);
      background: var(--color-brand-light); color: var(--color-brand);
      font-size: 15px; font-weight: 600; pointer-events: none;
    }

    .preview-modal {
      width: calc(100% - 48px); max-width: 560px;
      padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 16px;
    }
    .pv-head { display: flex; align-items: center; justify-content: space-between; }
    .pv-head h2 { margin: 0; font-family: var(--font-heading); font-size: 18px; }
    .pv-img {
      position: relative; display: flex; align-items: center; justify-content: center;
      background: var(--color-bg-light); border-radius: var(--radius-md); overflow: hidden;
    }
    .pv-img img { max-width: 100%; max-height: 55vh; max-height: 55dvh; object-fit: contain; display: block; }
    .pv-uploading {
      position: absolute; bottom: 10px; right: 10px;
      padding: 4px 10px; border-radius: var(--radius-pill);
      background: rgba(15, 23, 42, 0.6); color: var(--color-white);
      font-size: 12px; font-weight: 600;
    }
    .pv-foot { display: flex; align-items: center; gap: 10px; }
    .pv-foot .input { flex: 1; }

    .lightbox-img {
      max-width: calc(100vw - 64px); max-height: calc(100vh - 64px); max-height: calc(100dvh - 64px);
      border-radius: var(--radius-md); box-shadow: var(--shadow-lg);
    }

    /* ── Móvil ──
       El corte es 968px, el mismo del shell: al abrir un chat la app entra en
       modo inmersivo (sin cabecera ni barra de pestañas) y el hilo ocupa la
       pantalla entera, como cualquier app de mensajería. */
    @media (max-width: 968px) {
      .inbox { grid-template-columns: 1fr; }
      .thread { display: none; }
      .inbox.thread-open .chat-list { display: none; }
      .inbox.thread-open .thread { display: flex; }
      .back-btn { display: flex; }
      .thread-head { padding: 12px 14px; gap: 10px; }
      /* Los controles del chat se mueven a la hoja de acciones. */
      .thread-actions { display: none; }
      .thread-more { display: flex; }
      .messages { padding: 14px 14px 6px; }
      .bubble { max-width: 84%; }
      .composer { padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 0px)); }
      /* La cabecera de la lista se compacta: en el teléfono la mitad de la
         pantalla no puede ser filtros. El título ya lo pinta la propia página. */
      .blocked-banner { margin: 0 14px 8px; }
      .list-head { padding: 14px 16px 10px; gap: 10px; }
      .list-title h1 { font-size: 18px; }
      .chat-item { padding: 14px 16px; }
      .media-img, .media-video { width: 240px; }
      /* En el hilo solo caben las acciones esenciales: el resto vive en el
         panel del contacto, al que se llega desde la cabecera. */
      .chat-item, .back-btn, .thread-more { min-height: 44px; }
      /* Los mensajes son lo único seleccionable del hilo. */
      .bubble { user-select: text; -webkit-user-select: text; }

      /* ── Tipografía del móvil ──
         Los tamaños del escritorio (12,5px de vista previa, 14px de mensaje)
         se leen bien en una columna de 360px a 60cm de distancia, no en un
         teléfono en la mano. Aquí se sube lo que de verdad se lee: el nombre
         de quien escribe, la vista previa y el texto del mensaje. */
      .chat-name { font-size: 16px; }
      .chat-preview { font-size: 14.5px; line-height: 1.35; }
      .chat-time, .chat-account { font-size: 12px; }
      .tag { font-size: 11.5px; padding: 3px 9px; }
      .unread { font-size: 12px; min-width: 22px; height: 22px; }
      .list-empty { font-size: 14.5px; }

      .thread-name { font-size: 16.5px; }
      .thread-sub { font-size: 13px; }
      .bubble-text { font-size: 16px; line-height: 1.5; }
      .meta { font-size: 11.5px; }
      .day-sep { font-size: 12.5px; }
      .doc-name { font-size: 14.5px; }
      .doc-meta small { font-size: 12px; }
      .agent-label { font-size: 11px; }
      .bubble { max-width: 88%; }

      /* El compositor: sin el botón de emojis el campo respira y el
         placeholder deja de partirse en dos líneas. */
      .emoji-btn { display: none; }
      .composer-row { gap: 6px; }
      .composer-input { min-height: 48px; }
    }
  `],
})
export class InboxComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private document = inject(DOCUMENT);
  private platform = inject(PlatformService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  readonly calls = inject(CallsService);
  private confirmSvc = inject(ConfirmService);
  private realtime = inject(ConversationsRealtimeService);
  private outbox = inject(OutboxService);
  private chrome = inject(AppChromeService);
  private push = inject(PushService);
  private nativePush = inject(NativePushService);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);

  readonly MessagesSquare = MessagesSquare;
  readonly Users = Users;
  readonly UserCheck = UserCheck;
  readonly UserMinus = UserMinus;
  readonly Hand = Hand;
  readonly Megaphone = Megaphone;
  readonly Send = Send;
  readonly Reply = Reply;
  readonly Copy = Copy;
  readonly Sparkles = Sparkles;
  readonly Link2 = Link2;
  readonly Mail = Mail;
  readonly SquarePen = SquarePen;
  readonly MessageCircle = MessageCircle;
  readonly Paperclip = Paperclip;
  readonly ImageIcon = ImageIcon;
  readonly Video = Video;
  readonly FileText = FileText;
  readonly Mic = Mic;
  readonly Square = Square;
  readonly Bot = Bot;
  readonly Plug = Plug;
  readonly Search = Search;
  readonly Check = Check;
  readonly CheckCheck = CheckCheck;
  readonly ReadIcon = ReadIcon;
  readonly Clock = Clock;
  readonly AlertCircle = AlertCircle;
  readonly WifiOff = WifiOff;
  readonly X = X;
  readonly Trash2 = Trash2;
  readonly ArrowLeft = ArrowLeft;
  readonly Download = Download;
  readonly MapPin = MapPin;
  readonly Instagram = Instagram;
  readonly Facebook = Facebook;
  readonly Globe = Globe;
  readonly RefreshCw = RefreshCw;
  readonly Smile = Smile;
  readonly UserRound = UserRound;
  readonly PhoneForwarded = PhoneForwarded;
  readonly UserPlus = UserPlus;
  readonly ContactRound = ContactRound;
  readonly Target = Target;
  readonly CircleDollarSign = CircleDollarSign;
  readonly Phone = Phone;
  readonly MoreVertical = MoreVertical;
  readonly ShieldBan = ShieldBan;
  readonly SquareCheck = SquareCheck;
  readonly ShieldCheck = ShieldCheck;
  readonly Tag = Tag;
  readonly CalendarPlus = CalendarPlus;
  readonly ListChecks = ListChecks;
  readonly BanIcon = BanIcon;

  readonly emojis = EMOJIS;

  conversations = signal<Conv[]>([]);
  accounts = signal<InboxAccount[]>([]);
  accountId = signal('');
  /** '' = todos los canales. Filtra el selector y la propia consulta. */
  channel = signal<'' | Channel>('');

  /** Chats o correos: dos bandejas con la misma vista, cada una con su lista. */
  box = signal<Box>('chats');

  private chatAccounts = computed(() => this.accounts().filter(a => a.channel !== 'email'));
  emailAccounts = computed(() => this.accounts().filter(a => a.channel === 'email'));
  /** Las pestañas Chats/Correos solo aparecen si hay algún buzón conectado. */
  hasEmail = computed(() => this.emailAccounts().length > 0);
  /** Cuentas de la bandeja visible. */
  boxAccounts = computed(() => (this.box() === 'email' ? this.emailAccounts() : this.chatAccounts()));

  boxTabs = computed(() => {
    const unread = (list: InboxAccount[]) => list.reduce((n, a) => n + (a.unread ?? 0), 0);
    return [
      { key: 'chats' as const, label: 'Chats', unread: unread(this.chatAccounts()) },
      { key: 'email' as const, label: 'Correos', unread: unread(this.emailAccounts()) },
    ];
  });

  /** El hilo abierto es un correo: cambia el redactor (asunto, sin emojis ni voz). */
  isEmail = computed(() => this.selected()?.channel === 'email');
  /** Instagram y Messenger: ventana de 24 h sin plantillas (HU119). */
  isMetaDm = computed(() => ['instagram', 'messenger'].includes(this.selected()?.channel ?? ''));
  channelName = computed(() => (this.selected()?.channel === 'instagram' ? 'Instagram' : 'Messenger'));
  /** Historias cuya miniatura ya caducó en Meta (se muestran sin imagen). */
  brokenStory = signal<ReadonlySet<string>>(new Set());
  markStoryBroken(id: string) { this.brokenStory.update(s => new Set(s).add(id)); }
  /** Asunto del correo que se va a enviar; se propone "Re: <asunto del hilo>". */
  subject = signal('');

  /** Solo tiene sentido mostrar las pestañas si hay cuentas de más de un canal. */
  hasMultipleChannels = computed(
    () => new Set(this.chatAccounts().map(a => a.channel)).size > 1,
  );

  /** Cuentas del canal elegido; con '' se devuelven todas las de la bandeja. */
  private accountsInChannel = computed(() => {
    const ch = this.channel();
    const list = this.boxAccounts();
    return ch ? list.filter(a => a.channel === ch) : list;
  });

  /** Agrupadas por canal para los `optgroup` del selector. */
  accountGroups = computed(() => {
    const groups: { channel: string; label: string; accounts: InboxAccount[] }[] = [];
    for (const ch of CHANNELS) {
      const list = this.accountsInChannel().filter(a => a.channel === ch.key);
      if (list.length) {
        groups.push({ channel: ch.key, label: ch.label, accounts: list });
      }
    }
    return groups;
  });

  channelTabs = computed(() => {
    const sum = (list: InboxAccount[], k: 'total' | 'unread') =>
      list.reduce((n, a) => n + (a[k] ?? 0), 0);
    const all = this.chatAccounts();
    return [
      { key: '' as const, label: 'Todo', total: sum(all, 'total'), unread: sum(all, 'unread') },
      // Solo los canales que el tenant tiene conectados: una pestaña vacía no aporta.
      ...CHANNELS.filter(c => all.some(a => a.channel === c.key)).map(c => {
        const list = all.filter(a => a.channel === c.key);
        return { key: c.key, label: c.label, total: sum(list, 'total'), unread: sum(list, 'unread') };
      }),
    ];
  });

  channelLabel = computed(() => {
    const ch = this.channel();
    const found = CHANNELS.find(c => c.key === ch);
    return found ? ` de ${found.label}` : '';
  });

  totalForChannel = computed(() =>
    this.accountsInChannel().reduce((n, a) => n + (a.total ?? 0), 0),
  );
  messages = signal<Msg[]>([]);
  selectedId = signal<string | null>(null);
  search = signal('');
  /** Mensaje al que saltar al abrir un chat encontrado por la búsqueda (HU74). */
  private jumpTo: string | null = null;
  /** Mensaje resaltado un momento tras el salto. */
  hitId = signal<string | null>(null);
  private hitTimer?: ReturnType<typeof setTimeout>;
  filter = signal<Filter>('all');
  /** Filtros que resuelve el servidor: agente IA y etiquetas del contacto. */
  agentFilter = signal('');
  tagFilter = signal<string[]>([]);
  blockedFilter = signal(false);
  /** Campaña de origen: `ad:<id>` o `campaign:<id>`. */
  campaignFilter = signal('');

  loadingList = signal(true);
  loadingMessages = signal(false);
  loadingOlder = signal(false);
  uploading = signal(false);
  typing = signal(false);

  draft = signal('');
  /** Mensaje que se está citando; null si no se responde a nada. */
  replyTo = signal<Msg | null>(null);
  /** Mensaje con el menú de pulsación larga abierto (HU38). */
  msgMenu = signal<Msg | null>(null);

  openMsgMenu(m: Msg) {
    if (!m.text && this.isEmail()) return;
    this.msgMenu.set(m);
  }

  copyMsg(m: Msg) {
    this.msgMenu.set(null);
    navigator.clipboard.writeText(m.text || '').then(
      () => this.toast.success('Texto copiado'),
      () => this.toast.error('No se pudo copiar el texto'),
    );
  }
  attachment = signal<{ url: string; key?: string; type: MsgType; mimeType: string; filename: string; size: number } | null>(null);
  /** Hoja de acciones del chat en móvil. */
  threadMenu = signal(false);
  /** Puede eliminar chats (administrador o "Eliminar" marcado en Bandeja). */
  canDelete = signal(false);
  listMenu = signal(false);
  selecting = signal(false);
  picked = signal<Set<string>>(new Set());
  trashOpen = signal(false);
  blockedOpen = signal(false);
  blockDialog = signal<{ mode: 'block' | 'delete'; convs: Conv[] } | null>(null);
  attachOpen = signal(false);
  emojiOpen = signal(false);
  lightbox = signal<string | null>(null);
  /** Imagen pegada, arrastrada o elegida, antes de enviarla (vista previa local). */
  mediaPreview = signal<{ src: string; filename: string } | null>(null);
  dragOver = signal(false);
  /** Invalida subidas en curso al cancelar: su respuesta llega tarde y se ignora. */
  private uploadSeq = 0;
  /** Contador de burbujas provisionales del envío optimista. */

  recording = signal(false);
  recordingSeconds = signal(0);
  /** true cuando se grabó con un toque: la barra manda, no el dedo. */
  manosLibres = signal(false);

  private scroller = viewChild<ElementRef<HTMLDivElement>>('scroller');
  private composerInput = viewChild<ElementRef<HTMLTextAreaElement>>('composerInput');
  private captionInput = viewChild<ElementRef<HTMLInputElement>>('captionInput');
  private quickActions = viewChild<InboxActionsComponent>('qa');
  private mediaInput = viewChild<ElementRef<HTMLInputElement>>('mediaInput');
  private docInput = viewChild<ElementRef<HTMLInputElement>>('docInput');
  private audioInput = viewChild<ElementRef<HTMLInputElement>>('audioInput');

  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private recordingTimer: ReturnType<typeof setInterval> | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private stream: MediaStream | null = null;

  /** Por debajo de esto la pulsación fue un toque, no un "mantener pulsado". */
  private static readonly TOQUE_CORTO_MS = 400;
  /** Momento del `pointerdown`, para distinguir toque de pulsación larga. */
  private pulsadoEn = 0;
  /** `getUserMedia` en vuelo: el permiso puede tardar y el dedo levantarse antes. */
  private arrancando = false;
  private soltadoAntesDeArrancar = false;
  private allLoaded = false;

  // ── Ventana de 24 h de WhatsApp Cloud API (HU27) ──
  /** Lo que dijo el servidor al abrir el chat. */
  private serverWindow = signal<ChatWindow | null>(null);
  /** Reloj para la cuenta atrás; basta con el minuto. */
  private now = signal(Date.now());
  private windowTick = (() => {
    const t = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  })();
  templateOpen = signal(false);

  /** Abierta, cerrada o sin ventana; se reabre sola cuando el cliente escribe. */
  chatWindow = computed(() => {
    const lastIn = [...this.messages()].reverse().find(m => m.direction === 'in');
    return windowState(this.serverWindow(), lastIn?.at, this.now());
  });

  windowLeft = computed(() => formatLeft(this.chatWindow().msLeft));

  private loadWindow(id: string) {
    this.serverWindow.set(null);
    this.http.get<ChatWindow>(`${API}/conversations/${id}/window`, { context: silentRequest() }).subscribe({
      next: w => { if (this.selectedId() === id) this.serverWindow.set(w); },
      // Sin el dato se deja escribir: el backend rechaza con un mensaje claro.
      error: () => {},
    });
  }

  onTemplateSent(raw: unknown) {
    this.templateOpen.set(false);
    this.upsertMessage(raw as Msg);
    this.scrollToBottom();
  }

  callContact() {
    const c = this.selected();
    if (!c) return;
    this.calls.open({ contact: c.contact, contactName: c.contactName, accountId: c.accountId });
  }

  selected = computed(() => this.conversations().find(c => c._id === this.selectedId()) ?? null);

  visibleConversations = computed(() => {
    const f = this.filter();
    return this.conversations().filter(c => {
      if (f === 'unread') return c.unreadCount > 0;
      if (f === 'auto') return c.autoReply;
      if (f === 'mine') return this.isMine(c);
      if (f === 'unassigned') return !c.autoReply && !c.takenOverBy;
      return true;
    });
  });

  /** Usuario conectado y si supervisa la bandeja (puede reasignar chats ajenos). */
  me = computed(() => this.auth.currentUser()?.id ?? '');
  supervisor = computed(() => SUPERVISOR_ROLES.includes(this.auth.currentUser()?.role ?? ''));

  /** Contadores de las pestañas "Mías" y "Sin asignar" sobre la lista cargada. */
  assignmentCounts = computed(() => {
    let mine = 0, unassigned = 0;
    for (const c of this.conversations()) {
      if (this.isMine(c)) mine++;
      else if (!c.autoReply && !c.takenOverBy && c.status !== 'closed') unassigned++;
    }
    return { mine, unassigned };
  });

  team = signal<TeamMember[]>([]);
  assignOpen = signal(false);
  assigning = signal(false);

  /** Mensajes agrupados por día para los separadores del hilo. */
  groupedMessages = computed(() => {
    const groups: { day: string; items: Msg[] }[] = [];
    for (const m of this.messages()) {
      const day = this.dayLabel(m.at);
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(m);
      else groups.push({ day, items: [m] });
    }
    return groups;
  });

  constructor() {
    // Con un chat abierto en el móvil, el hilo ocupa la pantalla entera: el
    // shell esconde su cabecera y su barra de pestañas mientras dure.
    effect(() => this.chrome.immersive.set(!!this.selectedId()));
    // El chat abierto queda en la URL (`?c=<id>`): el service worker y la app
    // la miran para no avisar de un mensaje que ya se está leyendo.
    effect(() => {
      const id = this.selectedId();
      if ((this.route.snapshot.queryParamMap.get('c') ?? null) === id) return;
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { c: id },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
    // Un push que llega con la app en segundo plano puede adelantarse al
    // websocket (o llegar con él dormido): al volver, se refresca la lista.
    effect(() => {
      if (this.push.lastPush() > 0) this.onPushReceived();
    });
  }

  ngOnInit() {
    this.loadAccounts();
    this.loadConversations();
    this.loadPermissions();
    // El aviso de derivación enlaza a /inbox?c=<id>: abre ese chat al entrar.
    const deepLink = this.route.snapshot.queryParamMap.get('c');
    if (deepLink) this.openById(deepLink);
    // El enlace puede cambiar sin recargar el componente (al tocar una
    // notificación con la app ya abierta en la bandeja).
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const id = params.get('c');
      if (id && id !== this.selectedId()) this.openById(id);
    });
    this.listenRealtime();
    // Red de seguridad por si el websocket se cae.
    this.pollTimer = setInterval(() => {
      if (this.realtime.connected()) return;
      this.loadConversations(false);
      this.syncMessages();
    }, 15_000);
  }

  ngOnDestroy() {
    this.chrome.exitImmersive();
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.stopAllRecording();
    this.revokePreview();
  }

  /** Recarga tras un push: la lista siempre, el hilo abierto si lo hay. */
  private onPushReceived() {
    this.loadConversations(false);
    if (this.selectedId()) this.loadMessages(false);
  }

  // ── Datos ──

  loadAccounts(silent = false) {
    this.http.get<InboxAccount[]>(`${API}/conversations/accounts`, {
      ...(silent ? { context: silentRequest() } : {}),
    }).subscribe({
      next: list => {
        this.accounts.set(list);
        // Empresa que solo tiene correo: la pestaña de chats estaría vacía.
        if (this.box() === 'chats' && !this.selectedId() && list.length && list.every(a => a.channel === 'email')) {
          this.box.set('email');
          this.loadConversations(false);
        }
        // Si la cuenta seleccionada desapareció, vuelve a "todas".
        if (this.accountId() && !list.some(a => a._id === this.accountId())) {
          this.accountId.set('');
          this.loadConversations(false);
        }
      },
      error: () => this.accounts.set([]),
    });
  }

  loadConversations(showLoader = true) {
    if (showLoader) this.loadingList.set(true);
    const params = new URLSearchParams();
    const q = this.search().trim();
    if (q) params.set('q', q);
    if (this.agentFilter()) params.set('agentId', this.agentFilter());
    if (this.tagFilter().length) params.set('tags', this.tagFilter().join(','));
    if (this.blockedFilter()) params.set('blocked', 'true');
    if (this.campaignFilter()) params.set('campaign', this.campaignFilter());
    if (this.accountId()) params.set('accountId', this.accountId());
    // Con una cuenta concreta el canal sobra: el accountId ya lo determina.
    else if (this.box() === 'email') params.set('channel', 'email');
    else if (this.channel()) params.set('channel', this.channel());
    // Pestaña "Chats" con correo conectado: todo menos el correo.
    else if (this.hasEmail()) params.set('channel', CHAT_CHANNELS.join(','));
    const query = params.toString();
    const url = `${API}/conversations${query ? `?${query}` : ''}`;
    this.http.get<Conv[]>(url, showLoader ? {} : { context: silentRequest() }).subscribe({
      next: list => { this.conversations.set(list); this.loadingList.set(false); },
      error: () => {
        this.loadingList.set(false);
        // Las relecturas automáticas (sin red, por ejemplo) no avisan cada vez.
        if (showLoader) this.toast.error('No se pudieron cargar las conversaciones');
      },
    });
  }

  reload() { this.loadAccounts(); this.loadConversations(); if (this.selectedId()) this.loadMessages(); }

  /** Abre un chat por id aunque todavía no esté en la lista cargada (deep link). */
  private openById(id: string) {
    this.selectedId.set(id);
    this.loadMessages();
    this.http.get<Conv>(`${API}/conversations/${id}`).subscribe({
      next: conv => {
        // Un enlace a un correo abre la bandeja de correos.
        const box: Box = conv.channel === 'email' ? 'email' : 'chats';
        if (this.box() !== box) {
          this.box.set(box);
          this.channel.set('');
          this.accountId.set('');
          this.loadConversations(false);
        }
        this.upsertConv(conv);
        this.subject.set(this.replySubject(conv.emailSubject));
        this.markRead(conv._id);
      },
      error: () => {
        this.selectedId.set(null);
        this.toast.error('No se encontró la conversación');
      },
    });
  }

  onSearch(value: string) {
    this.search.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.loadConversations(false), 300);
  }

  onServerFilterChange() {
    this.closeThread();
    this.loadConversations();
  }

  /** Cambia entre chats y correos; cada bandeja empieza en "todas las cuentas". */
  setBox(b: Box) {
    if (this.box() === b) return;
    this.box.set(b);
    this.channel.set('');
    this.accountId.set('');
    this.closeThread();
    this.loadConversations();
  }

  /** Cambia el canal; si la cuenta elegida no pertenece a él, se vuelve a "todas". */
  setChannel(ch: '' | Channel) {
    if (this.channel() === ch) return;
    this.channel.set(ch);
    const current = this.accounts().find(a => a._id === this.accountId());
    if (current && ch && current.channel !== ch) this.accountId.set('');
    this.closeThread();
    this.loadConversations();
  }

  /** Cambia la cuenta cuyas conversaciones se listan ('' = todas las conectadas). */
  setAccount(id: string) {
    if (this.accountId() === id) return;
    this.accountId.set(id);
    this.closeThread();
    this.loadConversations();
  }

  // ── Clasificación: etiquetas y envío al embudo ──
  classifyOpen = signal(false);
  savingClassify = signal(false);
  /** Etiquetas ya usadas en el tenant, para no reinventar variantes. */
  knownTags = signal<string[]>([]);
  /** Selección en curso; no se guarda hasta pulsar "Guardar". */
  draftTags = signal<string[]>([]);
  openLead = signal<{ _id: string; title: string; stage: string; currency?: string } | null>(null);
  newTag = '';
  pipelineStage = '';
  /** Etapas del embudo del tenant (las edita Seguimiento); se piden al abrir. */
  private leadStages = signal<{ key: string; label: string; outcome?: string }[]>([]);
  /** Etapas en las que tiene sentido dar de alta desde un chat: las abiertas. */
  stages = computed(() => {
    const open = this.leadStages().filter(st => !st.outcome).map(st => st.key);
    return open.length ? open : [...PIPELINE_STAGES];
  });

  /** Lo conocido del tenant, más lo ya elegido, más las sugerencias de partida. */
  tagOptions = computed(() => {
    const known = this.knownTags();
    const base = known.length ? known : SUGGESTED_TAGS;
    return [...new Set([...this.draftTags(), ...base])];
  });

  savingBlock = signal(false);
  /** Estado en curso del interruptor; parte de lo que trae la lista. */
  blockedContact = signal(false);

  /**
   * El alta/baja se aplica al instante, sin esperar a "Guardar": es una
   * petición explícita del cliente y dejarla a medias sería peor que no tenerla.
   */
  toggleDoNotContact(event: Event) {
    const conv = this.selected();
    if (!conv) return;
    const blocked = (event.target as HTMLInputElement).checked;
    this.savingBlock.set(true);
    this.http.patch<{ conversation: Conv; doNotContact: boolean }>(
      `${API}/conversations/${conv._id}/do-not-contact`, { blocked },
    ).subscribe({
      next: res => {
        this.savingBlock.set(false);
        this.blockedContact.set(res.doNotContact);
        this.upsertConv({ ...conv, ...res.conversation, doNotContact: res.doNotContact });
        this.toast.success(
          res.doNotContact
            ? 'Ya no recibirá campañas ni respuestas automáticas'
            : 'Vuelve a recibir comunicaciones',
        );
      },
      error: err => {
        this.savingBlock.set(false);
        // Se revierte el interruptor: el estado que se ve tiene que ser el real.
        this.blockedContact.set(!blocked);
        this.toast.error(err.error?.message || 'No se pudo actualizar la lista');
      },
    });
  }

  openClassify() {
    const conv = this.selected();
    if (!conv) return;
    this.blockedContact.set(!!conv.doNotContact);
    this.newTag = '';
    this.pipelineStage = this.stages()[0];
    this.loadStages();
    this.draftTags.set([...(conv.tags ?? [])]);
    this.openLead.set(null);
    this.classifyOpen.set(true);

    this.http.get<string[]>(`${API}/conversations/tags`, { context: silentRequest() })
      .subscribe({ next: t => this.knownTags.set(t ?? []), error: () => undefined });

    // El chat puede tener ya una oportunidad abierta: entonces no se ofrece crear otra.
    if (conv.customerId) {
      this.http.get<{ leads: { _id: string; title: string; stage: string; status?: string }[] }>(
        `${API}/conversations/${conv._id}/contact`, { context: silentRequest() },
      ).subscribe({
        next: card => {
          const abierta = (card.leads ?? []).find(l => l.status !== 'won' && l.status !== 'lost');
          this.openLead.set(abierta ?? null);
        },
        error: () => undefined,
      });
    }
  }

  closeClassify() { this.classifyOpen.set(false); }

  toggleTag(tag: string) {
    this.draftTags.update(list =>
      list.includes(tag) ? list.filter(t => t !== tag) : [...list, tag],
    );
  }

  addTag() {
    const tag = this.newTag.trim();
    if (!tag) return;
    if (!this.draftTags().includes(tag)) this.draftTags.update(l => [...l, tag]);
    this.newTag = '';
  }

  saveTags() {
    const conv = this.selected();
    if (!conv) return;
    this.savingClassify.set(true);
    this.http.patch<{ conversation: Conv }>(`${API}/conversations/${conv._id}/tags`, {
      tags: this.draftTags(),
    }).subscribe({
      next: res => {
        this.savingClassify.set(false);
        // El backend devuelve la conversación ya enlazada al contacto; las
        // etiquetas se reflejan al vuelo en la lista sin recargarla entera.
        this.upsertConv({ ...res.conversation, tags: this.draftTags() });
        this.classifyOpen.set(false);
        this.toast.success('Clasificación guardada');
      },
      error: err => {
        this.savingClassify.set(false);
        this.toast.error(err.error?.message || 'No se pudo guardar la clasificación');
      },
    });
  }

  sendToPipeline() {
    const conv = this.selected();
    if (!conv) return;
    this.savingClassify.set(true);
    this.http.post<{ conversation: Conv; lead: { _id: string; title: string; stage: string }; created: boolean }>(
      `${API}/conversations/${conv._id}/lead`, { stage: this.pipelineStage },
    ).subscribe({
      next: res => {
        this.savingClassify.set(false);
        this.openLead.set(res.lead);
        this.upsertConv({ ...res.conversation, tags: this.draftTags() });
        this.toast.success(
          res.created ? 'Enviado a Seguimiento' : 'Este cliente ya tenía una oportunidad abierta',
        );
      },
      error: err => {
        this.savingClassify.set(false);
        this.toast.error(err.error?.message || 'No se pudo enviar a seguimiento');
      },
    });
  }

  // ── Venta desde el chat (HU110) ──
  saleOpen = signal(false);
  savingSale = signal(false);

  openSale() { this.saleOpen.set(true); }

  closeSale() { this.saleOpen.set(false); }

  confirmSale({ value, currency }: SaleDialogResult) {
    const conv = this.selected();
    if (!conv || this.savingSale()) return;
    this.savingSale.set(true);
    this.http.post<{
      conversation: Conv;
      lead: { _id: string; title: string; stage: string };
      attribution: { fromAd: boolean; metaEnabled: boolean };
    }>(`${API}/conversations/${conv._id}/sale`, { value, currency }).subscribe({
      next: res => {
        this.savingSale.set(false);
        this.saleOpen.set(false);
        // Ganada: ya no hay oportunidad abierta para este chat.
        this.openLead.set(null);
        this.upsertConv({ ...conv, ...res.conversation });
        const { fromAd, metaEnabled } = res.attribution;
        this.toast.success(
          fromAd && metaEnabled ? 'Venta registrada. Meta Ads recibirá la compra de este anuncio.'
          : fromAd ? 'Venta registrada. Activa «Enviar conversiones a Meta Ads» en Configuración → WhatsApp para que Meta la reciba.'
          : 'Venta registrada. Este chat no vino de un anuncio.',
        );
      },
      error: err => {
        this.savingSale.set(false);
        this.toast.error(err.error?.message || 'No se pudo registrar la venta');
      },
    });
  }

  // ── Contacto del CRM ──
  contactModal = signal(false);
  savingContact = signal(false);
  crmLeads = signal<{ _id: string; title: string; stage: string }[]>([]);
  /** Responsable del contacto vinculado a la conversación abierta. */
  crmOwner = signal<OwnerRef | null>(null);
  contactForm = {
    name: '', phone: '', email: '', tags: '', notes: '',
    createLead: false, leadTitle: '',
  };

  /** Etiqueta legible de la etapa del embudo (el backend guarda la clave). */
  stageLabel(key: string): string {
    return this.leadStages().find(st => st.key === key)?.label ?? LEAD_STAGE_LABELS[key] ?? key;
  }

  private loadStages() {
    this.http.get<{ key: string; label: string; outcome?: string }[]>(`${API}/leads/stages`, { context: silentRequest() })
      .subscribe({
        next: list => {
          this.leadStages.set(list ?? []);
          if (!this.stages().includes(this.pipelineStage)) this.pipelineStage = this.stages()[0];
        },
        // Sin acceso a Seguimiento se queda con los nombres por defecto.
        error: () => undefined,
      });
  }

  openContactModal() {
    const conv = this.selected();
    if (!conv) return;
    this.crmLeads.set([]);
    this.contactForm = {
      name: conv.contactName ?? '',
      // En WhatsApp el identificador del chat ya es el número del cliente.
      phone: conv.channel === 'whatsapp' ? conv.contact : '',
      email: '', tags: '', notes: '',
      createLead: false, leadTitle: '',
    };
    this.contactModal.set(true);
    if (conv.customerId) this.loadCrmCard(conv._id);
    this.loadStages();
  }

  closeContactModal() { this.contactModal.set(false); }

  /** Trae el contacto ya vinculado para poder revisarlo y completarlo. */
  private loadCrmCard(convId: string) {
    this.http
      .get<{ customer: { name: string; phone?: string; email?: string; tags?: string[]; notes?: string; ownerId?: OwnerRef | null } | null; leads: { _id: string; title: string; stage: string }[] }>(
        `${API}/conversations/${convId}/contact`,
      )
      .subscribe({
        next: card => {
          this.crmLeads.set(card.leads ?? []);
          this.crmOwner.set(card.customer?.ownerId ?? null);
          if (card.customer) {
            this.contactForm = {
              ...this.contactForm,
              name: card.customer.name,
              phone: card.customer.phone ?? this.contactForm.phone,
              email: card.customer.email ?? '',
              tags: (card.customer.tags ?? []).join(', '),
              notes: card.customer.notes ?? '',
            };
          }
        },
        error: () => {},
      });
  }

  saveContact() {
    const conv = this.selected();
    if (!conv) return;
    if (!this.contactForm.name.trim()) {
      this.toast.error('El nombre es obligatorio');
      return;
    }
    this.savingContact.set(true);
    const body = {
      name: this.contactForm.name.trim(),
      phone: this.contactForm.phone.trim() || undefined,
      email: this.contactForm.email.trim() || undefined,
      tags: this.contactForm.tags
        .split(',')
        .map(t => t.trim())
        .filter(Boolean),
      notes: this.contactForm.notes.trim() || undefined,
      createLead: this.contactForm.createLead,
      leadTitle: this.contactForm.leadTitle.trim() || undefined,
    };
    this.http
      .post<{ conversation: Conv; customer: { name: string }; lead?: { _id: string } }>(
        `${API}/conversations/${conv._id}/contact`,
        body,
      )
      .subscribe({
        next: res => {
          this.upsertConv(res.conversation);
          this.savingContact.set(false);
          this.contactModal.set(false);
          this.toast.success(
            res.lead
              ? 'Contacto guardado y oportunidad creada'
              : 'Contacto guardado en Clientes',
          );
        },
        error: err => {
          this.toast.error(err.error?.message || 'No se pudo guardar el contacto');
          this.savingContact.set(false);
        },
      });
  }

  goToLeads() {
    this.contactModal.set(false);
    void this.router.navigate(['/leads']);
  }

  /**
   * A quién del equipo se le avisó la derivación. Las derivaciones antiguas
   * guardan solo el número de WhatsApp; las nuevas, el canal y el destinatario.
   */
  notifiedList(c: Conv): string {
    return (c.escalationNotifiedTo ?? []).map(n => /^\d+$/.test(n) ? `WhatsApp +${n}` : n).join(', ');
  }

  /** Etiqueta de la cuenta por la que entra la conversación. */
  accountName(c: Conv): string {
    return this.accounts().find(a => a._id === c.accountId)?.label ?? '';
  }

  openConversation(c: Conv) {
    if (this.selectedId() === c._id) return;
    this.selectedId.set(c._id);
    this.messages.set([]);
    this.draft.set('');
    this.subject.set(this.replySubject(c.emailSubject));
    this.clearAttachment();
    this.revokePreview();
    this.allLoaded = false;
    this.templateOpen.set(false);
    this.jumpTo = c.match && this.search().trim() ? c.match.messageId : null;
    this.loadMessages();
    this.loadWindow(c._id);
    // Siempre: el contador local puede ir por detrás del servidor.
    this.markRead(c._id);
  }

  closeThread() { this.selectedId.set(null); }

  private loadMessages(showLoader = true) {
    const id = this.selectedId();
    if (!id) return;
    if (showLoader) this.loadingMessages.set(true);
    this.http.get<Msg[]>(`${API}/conversations/${id}/messages?limit=50`, {
      ...(showLoader ? {} : { context: silentRequest() }),
    }).subscribe({
      next: list => {
        if (this.selectedId() !== id) return;
        this.messages.set([...list, ...this.pendingBubbles(id, list)]);
        this.loadingMessages.set(false);
        this.allLoaded = list.length < 50;
        if (this.jumpTo) this.jumpToMatch(id, this.jumpTo);
        else this.scrollToBottom();
      },
      error: () => {
        this.loadingMessages.set(false);
        this.toast.error('No se pudieron cargar los mensajes');
      },
    });
  }

  /**
   * Trae los últimos mensajes del chat abierto y los mezcla con los que ya se
   * ven, sin parpadeo ni perder lo cargado (HU23). Para cuando el socket pudo
   * perderse eventos.
   */
  private syncMessages() {
    const id = this.selectedId();
    if (!id) return;
    this.http.get<Msg[]>(`${API}/conversations/${id}/messages?limit=50`, { context: silentRequest() }).subscribe({
      next: latest => {
        if (this.selectedId() !== id) return;
        const known = new Set(this.messages().map(m => m._id));
        const fresh = latest.filter(m => !known.has(m._id));
        // Los provisionales que el servidor ya tiene (por su clientId) sobran.
        const confirmed = new Set(latest.map(m => m.clientId).filter(Boolean).map(c => `${TEMP_PREFIX}${c}`));
        this.messages.update(list =>
          mergeMessages(list.filter(m => !confirmed.has(m._id)), latest, m => m._id.startsWith(TEMP_PREFIX)));
        if (latest.length >= 50) this.allLoaded = false;
        if (fresh.length) this.scrollToBottom();
        // Igual que por el socket: lo que el cliente escribió ya está en pantalla.
        if (fresh.some(m => m.direction === 'in')) this.markRead(id);
      },
      error: () => undefined,
    });
  }

  onScroll() {
    const el = this.scroller()?.nativeElement;
    if (!el || el.scrollTop > 60 || this.loadingOlder() || this.allLoaded) return;
    const id = this.selectedId();
    const first = this.messages()[0];
    if (!id || !first) return;

    this.loadingOlder.set(true);
    const prevHeight = el.scrollHeight;
    this.http
      .get<Msg[]>(`${API}/conversations/${id}/messages?limit=50&before=${encodeURIComponent(first.at)}`)
      .subscribe({
        next: older => {
          if (older.length === 0) this.allLoaded = true;
          else this.messages.update(list => [...older, ...list]);
          this.loadingOlder.set(false);
          // Conserva la posición visual tras insertar arriba.
          setTimeout(() => { el.scrollTop = el.scrollHeight - prevHeight; });
        },
        error: () => this.loadingOlder.set(false),
      });
  }

  private markRead(id: string) {
    // El aviso del teléfono sobra en cuanto el chat está en pantalla.
    void this.nativePush.clearConversation(id);
    this.http.patch<Conv>(`${API}/conversations/${id}/read`, {}, {
      context: silentRequest(),
    }).subscribe({
      next: conv => {
        this.upsertConv(conv);
        this.refreshBadges();
      },
      error: () => this.refreshBadges(),
    });
  }

  /** Insignias del menú (fuera de esta pantalla) y de las pestañas por cuenta. */
  private refreshBadges() {
    this.realtime.refreshUnread();
    this.loadAccounts(true);
  }

  // ── Acciones sobre la conversación ──

  toggleAutoReply(event: Event) {
    const conv = this.selected();
    if (!conv) return;
    const enabled = (event.target as HTMLInputElement).checked;
    this.http.patch<Conv>(`${API}/conversations/${conv._id}/auto-reply`, { enabled }).subscribe({
      next: updated => {
        this.upsertConv(updated);
        this.toast.success(enabled ? 'El agente IA vuelve a responder este chat' : 'Tomaste el control del chat');
      },
      error: err => {
        (event.target as HTMLInputElement).checked = !enabled;
        this.toast.error(err.error?.message || 'No se pudo cambiar el modo de respuesta');
        if (err.status === 409) this.refreshSelected();
      },
    });
  }

  // ── Asignación ──

  isMine(c: Conv): boolean {
    return !!c.takenOverBy && c.takenOverBy === this.me();
  }

  ownedByOther(c: Conv): boolean {
    return !!c.takenOverBy && c.takenOverBy !== this.me();
  }

  /** Puede transferir, liberar o devolver a la IA: si es suyo, está libre o supervisa. */
  canManage(c: Conv): boolean {
    return !this.ownedByOther(c) || this.supervisor();
  }

  ownerLabel(c: Conv): string {
    if (this.isMine(c)) return 'Lo atiendes tú';
    if (c.takenOverBy) return c.takenOverByName || 'Otro vendedor';
    return 'Sin asignar';
  }

  sinceLabel(iso: string): string {
    const d = new Date(iso);
    const today = new Date().toDateString() === d.toDateString();
    return today
      ? `las ${d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}`
      : `el ${d.toLocaleDateString('es', { day: 'numeric', month: 'short' })}`;
  }

  composerPlaceholder(): string {
    if (this.isEmail()) return 'Escribe tu respuesta… (Ctrl + Enter para enviar)';
    const c = this.selected();
    if (c && !c.takenOverBy) return 'Escribe un mensaje… (al enviarlo, el chat pasa a ser tuyo)';
    return 'Escribe un mensaje…';
  }

  openAssign() {
    this.assignOpen.set(true);
    if (this.team().length) return;
    this.http.get<TeamMember[]>(`${API}/conversations/team`, { context: silentRequest() }).subscribe({
      next: list => this.team.set(list),
      error: () => this.team.set([]),
    });
  }

  /** Aplica una acción de asignación y refleja el resultado (o el conflicto). */
  private assignAction(path: string, body: object, ok: string) {
    const conv = this.selected();
    if (!conv || this.assigning()) return;
    this.assigning.set(true);
    this.http.post<Conv>(`${API}/conversations/${conv._id}/${path}`, body).subscribe({
      next: updated => {
        this.assigning.set(false);
        this.assignOpen.set(false);
        this.upsertConv(updated);
        this.toast.success(ok);
      },
      error: err => {
        this.assigning.set(false);
        this.toast.error(err.error?.message || 'No se pudo cambiar la asignación');
        // Otro se adelantó: se trae el estado real para que la pantalla no mienta.
        if (err.status === 409) this.refreshSelected();
      },
    });
  }

  take(force = false) {
    this.assignAction('take', { force }, 'Tomaste la conversación');
  }

  release() {
    this.assignAction('release', {}, 'Conversación liberada: queda sin asignar');
  }

  assignTo(m: TeamMember) {
    this.assignAction('assign', { userId: m._id },
      m._id === this.me() ? 'Tomaste la conversación' : `Conversación asignada a ${m.name}`);
  }

  returnToAi() {
    const conv = this.selected();
    if (!conv || this.assigning()) return;
    this.assigning.set(true);
    this.http.patch<Conv>(`${API}/conversations/${conv._id}/auto-reply`, { enabled: true }).subscribe({
      next: updated => {
        this.assigning.set(false);
        this.assignOpen.set(false);
        this.upsertConv(updated);
        this.toast.success('El agente IA vuelve a responder este chat');
      },
      error: err => {
        this.assigning.set(false);
        this.toast.error(err.error?.message || 'No se pudo devolver al agente IA');
      },
    });
  }

  private refreshSelected() {
    const id = this.selectedId();
    if (!id) return;
    this.http.get<Conv>(`${API}/conversations/${id}`, { context: silentRequest() })
      .subscribe({ next: conv => this.upsertConv(conv) });
  }

  toggleStatus() {
    const conv = this.selected();
    if (!conv) return;
    const status = conv.status === 'closed' ? 'open' : 'closed';
    this.http.patch<Conv>(`${API}/conversations/${conv._id}/status`, { status }).subscribe({
      next: updated => {
        this.upsertConv(updated);
        this.toast.success(status === 'closed' ? 'Conversación cerrada' : 'Conversación reabierta');
      },
      error: err => this.toast.error(err.error?.message || 'No se pudo actualizar el estado'),
    });
  }

  unsupportedLabel(m: Msg): string {
    if (m.rawType && UNSUPPORTED_LABEL[m.rawType]) return UNSUPPORTED_LABEL[m.rawType];
    // Otro subtipo que Meta nombra pero aún no tiene texto propio.
    if (m.rawType?.startsWith('unsupported:')) return `${UNSUPPORTED_LABEL['unsupported']} (tipo: ${m.rawType.slice(12)})`;
    return `Mensaje no soportado por el canal${m.rawType ? ` (${m.rawType})` : ''}`;
  }

  mediaUnavailableLabel(m: Msg): string {
    return `El cliente envió ${MEDIA_LABEL[m.type] ?? 'un archivo'}, pero no se pudo descargar. Pídele que lo reenvíe.`;
  }

  /**
   * Bloquear descarta lo que el contacto escriba (aunque se elimine el chat),
   * impide escribirle y lo pasa a no contactar; en WhatsApp lo bloquea también
   * en el canal. Bloquear abre el diálogo (motivo, todos los canales);
   * desbloquear solo pide confirmación.
   */
  async toggleBlock() {
    const conv = this.selected();
    if (!conv) return;
    if (!conv.blocked) {
      this.blockDialog.set({ mode: 'block', convs: [conv] });
      return;
    }
    const ok = await this.confirmSvc.confirm({
      title: 'Desbloquear contacto',
      message: `Volverás a recibir los mensajes de ${this.displayName(conv)}. Sigue en "No contactar" hasta que lo desmarques en Clasificar.`,
      confirmText: 'Desbloquear',
    });
    if (!ok) return;
    this.applyBlock(conv, false);
  }

  /** El usuario confirmó el diálogo de bloqueo (solo bloquear o eliminar y bloquear). */
  onBlockConfirmed(res: BlockDialogResult) {
    const d = this.blockDialog();
    this.blockDialog.set(null);
    if (!d) return;
    if (d.mode === 'block') this.applyBlock(d.convs[0], true, res);
    else this.bulkDelete(d.convs.map(c => c._id), res);
  }

  private applyBlock(conv: Conv, blocked: boolean, opts?: BlockDialogResult) {
    this.http.patch<{
      conversation: Conv; blocked: boolean; channelBlocked: boolean;
      channelError?: string; doNotContact?: boolean; blockedCount?: number;
    }>(`${API}/conversations/${conv._id}/block`, {
      blocked,
      ...(opts?.reason ? { reason: opts.reason } : {}),
      ...(opts?.allChannels ? { allChannels: true } : {}),
    }).subscribe({
      next: res => {
        this.upsertConv({
          ...conv, ...res.conversation,
          doNotContact: res.doNotContact ?? conv.doNotContact,
        });
        if (res.channelError)
          this.toast.error(
            `${res.blocked ? 'Bloqueado' : 'Desbloqueado'} en la plataforma, pero no en WhatsApp: ${res.channelError}`,
          );
        else if (res.blocked && (res.blockedCount ?? 1) > 1)
          this.toast.success(`Contacto bloqueado en ${res.blockedCount} canales`);
        else this.toast.success(res.blocked ? 'Contacto bloqueado' : 'Contacto desbloqueado');
      },
      error: err => this.toast.error(err.error?.message || 'No se pudo actualizar el bloqueo'),
    });
  }

  /** Manda el chat abierto a la papelera (se puede restaurar 30 días). */
  async deleteConversation() {
    const conv = this.selected();
    if (!conv) return;
    const ok = await this.confirmSvc.confirm({
      title: 'Eliminar conversación',
      message: `La conversación con ${this.displayName(conv)} irá a la papelera. Podrás restaurarla durante 30 días.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    this.http.delete(`${API}/conversations/${conv._id}`).subscribe({
      next: () => {
        this.removeConvs([conv._id]);
        this.toast.success('Conversación movida a la papelera');
      },
      error: err => this.toast.error(err.error?.message || 'No se pudo eliminar la conversación'),
    });
  }

  /** "Eliminar y bloquear" del chat abierto: una sola confirmación. */
  deleteAndBlockCurrent() {
    const conv = this.selected();
    if (conv) this.blockDialog.set({ mode: 'delete', convs: [conv] });
  }

  // ── Selección múltiple ──

  startSelecting() {
    this.listMenu.set(false);
    this.picked.set(new Set());
    this.selecting.set(true);
  }

  cancelSelecting() {
    this.selecting.set(false);
    this.picked.set(new Set());
  }

  isPicked(c: Conv) {
    return this.picked().has(c._id);
  }

  togglePick(c: Conv) {
    this.picked.update(set => {
      const next = new Set(set);
      if (next.has(c._id)) next.delete(c._id);
      else next.add(c._id);
      return next;
    });
  }

  /** Marca todas las visibles o, si ya lo están, ninguna. */
  togglePickAll() {
    const visible = this.visibleConversations().map(c => c._id);
    const all = visible.length > 0 && visible.every(id => this.picked().has(id));
    this.picked.set(all ? new Set() : new Set(visible));
  }

  allPicked = computed(() => {
    const visible = this.visibleConversations();
    return visible.length > 0 && visible.every(c => this.picked().has(c._id));
  });

  async deletePicked() {
    const ids = [...this.picked()];
    if (!ids.length) return;
    const ok = await this.confirmSvc.confirm({
      title: ids.length === 1 ? 'Eliminar conversación' : `Eliminar ${ids.length} conversaciones`,
      message: `${ids.length === 1 ? 'La conversación irá' : 'Las ' + ids.length + ' conversaciones irán'} a la papelera. Podrás restaurarlas durante 30 días.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    this.bulkDelete(ids);
  }

  deleteAndBlockPicked() {
    const convs = this.conversations().filter(c => this.picked().has(c._id));
    if (convs.length) this.blockDialog.set({ mode: 'delete', convs });
  }

  private bulkDelete(ids: string[], block?: BlockDialogResult) {
    this.http.post<{ trashed: number; ids: string[]; blocked: number; channelErrors?: string[] }>(`${API}/conversations/bulk-delete`, {
      ids,
      ...(block ? { block: true, allChannels: block.allChannels, ...(block.reason ? { reason: block.reason } : {}) } : {}),
    }).subscribe({
      next: res => {
        this.removeConvs(res.ids);
        this.cancelSelecting();
        const moved = res.trashed === 1 ? '1 conversación movida' : `${res.trashed} conversaciones movidas`;
        this.toast.success(
          block ? `${moved} a la papelera y ${res.blocked === 1 ? 'contacto bloqueado' : res.blocked + ' contactos bloqueados'}` : `${moved} a la papelera`,
        );
        if (res.channelErrors?.length) {
          this.toast.error(`Bloqueado en la plataforma, pero no en WhatsApp: ${res.channelErrors[0]}`);
        }
      },
      error: err => this.toast.error(err.error?.message || 'No se pudieron eliminar las conversaciones'),
    });
  }

  /** Quita chats de la lista (eliminados aquí o por otra persona). */
  private removeConvs(ids: string[]) {
    if (!ids.length) return;
    const gone = new Set(ids);
    this.conversations.update(list => list.filter(c => !gone.has(c._id)));
    if (this.picked().size) this.picked.update(set => new Set([...set].filter(id => !gone.has(id))));
    const open = this.selectedId();
    if (open && gone.has(open)) this.selectedId.set(null);
    this.realtime.refreshUnread();
  }

  /** Volvió de la papelera: entra en la lista como cualquier actualización. */
  onRestored(conv: Record<string, unknown>) {
    this.upsertConv(conv as unknown as Conv);
    this.realtime.refreshUnread();
  }

  openTrash() {
    this.listMenu.set(false);
    this.trashOpen.set(true);
  }

  openBlocked() {
    this.listMenu.set(false);
    this.blockedOpen.set(true);
  }

  isSupervisor = computed(() => ['SUPERADMIN', 'TENANT_ADMIN', 'MANAGER'].includes(this.auth.currentUser()?.role ?? ''));

  /** El agente responde los chats que quedaron sin respuesta en las últimas 24 h. */
  async agentCatchUp() {
    this.listMenu.set(false);
    const ok = await this.confirmSvc.confirm({
      title: 'Responder pendientes',
      message: 'El agente IA responderá ahora los chats en automático cuyo último mensaje es del cliente (de las últimas 24 h). Los mensajes salen a los clientes.',
      confirmText: 'Responder',
    });
    if (!ok) return;
    this.http.post<{ queued: number }>(`${API}/conversations/agent/catch-up`, {}).subscribe({
      next: r => this.toast.success(r.queued ? `El agente está respondiendo ${r.queued} conversaciones` : 'No hay conversaciones pendientes de respuesta'),
      error: err => this.toast.error(err.error?.message || 'No se pudo poner al día al agente'),
    });
  }

  private loadPermissions() {
    this.http
      .get<{ canDelete: boolean }>(`${API}/conversations/permissions`, { context: silentRequest() })
      .subscribe({
        next: res => this.canDelete.set(res.canDelete === true),
        error: () => this.canDelete.set(false),
      });
  }

  // ── Envío ──

  /**
   * En escritorio, Enter envía y Shift+Enter salta de línea, que es lo que
   * espera quien escribe con teclado. En un móvil no: ahí la tecla de la
   * derecha es un salto de línea y el mensaje se manda con el botón, como en
   * WhatsApp. Interceptarla obligaba a escribir todo de un tirón.
   */
  onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    // En un correo Enter es un salto de párrafo; se envía con Ctrl/Cmd + Enter.
    if (this.isEmail() && !event.ctrlKey && !event.metaKey) return;
    if (this.platform.esTactil()) return;
    event.preventDefault();
    void this.send();
  }

  /**
   * El textarea nace con una fila y crece con el texto hasta un tope. Sin esto
   * se quedaba en una línea: escribías tres párrafos y solo veías el último.
   */
  onDraftChange(valor: string) {
    this.draft.set(valor);
    this.ajustarAltura();
  }

  private ajustarAltura() {
    const el = this.composerInput()?.nativeElement;
    if (!el) return;
    // A 'auto' primero: si no, scrollHeight conserva el alto anterior y el
    // campo solo sabe crecer, nunca encoger al borrar.
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, COMPOSER_MAX_PX)}px`;
  }

  addEmoji(e: string) {
    this.draft.update(d => d + e);
    this.emojiOpen.set(false);
    this.ajustarAltura();
  }

  // ── Citas ──

  /** Mensaje citado por `m`, si sigue cargado en el hilo. */
  quoted(m: Msg): Msg | null {
    if (!m.replyToId) return null;
    return this.messages().find(x => x._id === m.replyToId) ?? null;
  }

  /** Resumen de una línea del mensaje citado, para la burbuja y la barra. */
  preview(m: Msg): string {
    const texto = (m.text ?? '').trim();
    if (texto) return texto.length > 80 ? `${texto.slice(0, 77)}…` : texto;
    return MEDIA_PREVIEW[m.type] ?? 'Mensaje';
  }

  /** Salta al mensaje citado y lo resalta un momento, como en WhatsApp. */
  scrollToMessage(id: string) {
    const el = this.document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('highlight');
    setTimeout(() => el.classList.remove('highlight'), 1600);
  }

  /**
   * Envío optimista, como en WhatsApp: la burbuja aparece al instante con el
   * reloj y el compositor queda libre para seguir escribiendo. El backend
   * responde en cuanto guarda el mensaje; el "enviado" o el fallo del
   * proveedor llegan después por el socket.
   */
  send() {
    const conv = this.selected();
    const att = this.attachment();
    const text = this.draft().trim();
    if (!conv || this.uploading()) return;
    if (!text && !att) return;

    const citado = this.isEmail() ? null : this.replyTo();
    const subject = this.isEmail() ? this.subject().trim() : '';
    // El id del dispositivo: si hay que reenviarlo (sin red), el servidor no lo duplica.
    const clientId = newClientId();
    const body = {
      clientId,
      ...(att
        ? { text, type: att.type, mediaUrl: att.url, mediaKey: att.key, mimeType: att.mimeType, filename: att.filename, size: att.size }
        : { text, type: 'text' as MsgType }),
      ...(citado && !citado._id.startsWith(TEMP_PREFIX) ? { replyToId: citado._id } : {}),
      ...(subject ? { subject } : {}),
    };

    const tempId = `${TEMP_PREFIX}${clientId}`;
    this.upsertMessage({
      _id: tempId,
      clientId,
      conversationId: conv._id,
      direction: 'out',
      author: 'human',
      type: body.type,
      text,
      mediaUrl: att?.url,
      mimeType: att?.mimeType,
      filename: att?.filename,
      size: att?.size,
      status: 'pending',
      at: new Date().toISOString(),
      replyToId: body.replyToId,
      subject: subject || undefined,
    });
    this.draft.set('');
    this.ajustarAltura();
    this.replyTo.set(null);
    this.clearAttachment();
    this.revokePreview();
    this.emojiOpen.set(false);
    this.scrollToBottom();
    // Escribir manualmente pausa al agente en el backend: reflejarlo ya.
    if (conv.autoReply || !conv.takenOverBy)
      this.upsertConv({ ...conv, autoReply: false, takenOverBy: this.me(), takenOverByName: this.auth.currentUser()?.name ?? null });

    // Pasa por la cola del dispositivo (HU24): sin red no se pierde y sale
    // solo al volver la conexión. El resultado llega por `outbox.sent$/changed$`.
    void this.outbox.send(conv._id, body as OutboxBody);
  }

  /** Solo se reintentan a mano los escritos en la bandeja (los de la API, no). */
  canRetry(m: Msg): boolean {
    return m.direction === 'out' && m.author === 'human' && !m.apiAccessName;
  }

  retrying = signal<Set<string>>(new Set());

  /** Sigue solo en el dispositivo: el servidor nunca lo guardó. */
  isLocal(m: Msg): boolean {
    return m._id.startsWith(TEMP_PREFIX);
  }

  /** Quita de la cola uno que el servidor rechaza (p. ej. contacto bloqueado). */
  async discardMessage(m: Msg) {
    const ok = await this.confirmSvc.confirm({
      title: 'Descartar mensaje',
      message: 'El mensaje no se envió y se borrará de este dispositivo.',
      confirmText: 'Descartar',
      danger: true,
    });
    if (!ok) return;
    this.outbox.discard(m._id.slice(TEMP_PREFIX.length));
    this.messages.update(list => list.filter(x => x._id !== m._id));
  }

  /**
   * Reintentar: el que no llegó al servidor sale de nuevo de la cola (mismo
   * clientId); el que el servidor guardó pero falló al entregarse se reenvía
   * en el backend.
   */
  retryMessage(m: Msg) {
    if (m._id.startsWith(TEMP_PREFIX)) {
      void this.outbox.retry(m._id.slice(TEMP_PREFIX.length));
      return;
    }
    const conv = this.selected();
    if (!conv || this.retrying().has(m._id)) return;
    this.retrying.update(s => new Set(s).add(m._id));
    const done = () => this.retrying.update(s => { const n = new Set(s); n.delete(m._id); return n; });
    this.http.post<Msg>(`${API}/conversations/${conv._id}/messages/${m._id}/retry`, {}, { context: silentRequest() }).subscribe({
      next: msg => { done(); this.upsertMessage(msg); },
      error: err => {
        done();
        this.toast.error(err.error?.message || 'No se pudo reintentar el mensaje');
        if (err.status === 409) this.syncMessages();
      },
    });
  }

  /** Burbuja provisional de un mensaje que sigue en la cola del dispositivo. */
  private outboxBubble(item: OutboxItem): Msg {
    const b = item.body;
    return {
      _id: `${TEMP_PREFIX}${item.clientId}`,
      clientId: item.clientId,
      conversationId: item.conversationId,
      direction: 'out',
      author: 'human',
      type: b.type as MsgType,
      text: b.text,
      mediaUrl: b.mediaUrl,
      mimeType: b.mimeType,
      filename: b.filename,
      size: b.size,
      replyToId: b.replyToId,
      subject: b.subject,
      status: OUTBOX_STATUS[item.state],
      error: item.error,
      at: item.createdAt,
    };
  }

  /** Lo que sigue en la cola de este chat y el servidor aún no tiene. */
  private pendingBubbles(conversationId: string, server: Msg[]): Msg[] {
    const known = new Set(server.map(m => m.clientId).filter(Boolean));
    return this.outbox.forConversation(conversationId)
      .filter(i => !known.has(i.clientId))
      .map(i => this.outboxBubble(i));
  }

  openAction(kind: ActionKind) { this.quickActions()?.open(kind); }

  /** El borrador se programó desde los accesos directos: sale del compositor. */
  onScheduledDraft() {
    this.draft.set('');
    this.ajustarAltura();
    this.clearAttachment();
    this.revokePreview();
  }

  /** Cambia la burbuja provisional por el mensaje real (sin duplicarlo si el socket llegó antes). */
  private replaceTemp(tempId: string, msg: Msg) {
    this.messages.update(list => {
      const sinTemp = list.filter(m => m._id !== tempId);
      return sinTemp.some(m => m._id === msg._id)
        ? sinTemp.map(m => (m._id === msg._id ? { ...msg, ...m } : m))
        : list.map(m => (m._id === tempId ? msg : m));
    });
  }

  /**
   * El socket puede traer el mensaje real antes que la respuesta HTTP: si hay
   * una burbuja provisional con el mismo contenido, ocupa su lugar.
   */
  private matchTemp(msg: Msg): string | null {
    if (msg.direction !== 'out' || msg.author !== 'human') return null;
    if (msg.clientId) {
      const byClient = `${TEMP_PREFIX}${msg.clientId}`;
      if (this.messages().some(m => m._id === byClient)) return byClient;
    }
    const temp = this.messages().find(m =>
      m._id.startsWith(TEMP_PREFIX) && m.status === 'pending' && m.type === msg.type
      && (m.text ?? '') === (msg.text ?? '') && (m.mediaUrl ?? '') === (msg.mediaUrl ?? ''));
    return temp?._id ?? null;
  }

  // ── Adjuntos ──

  transcriptLabel(type: MsgType): string {
    return TRANSCRIPT_LABEL[type] ?? 'Contenido del adjunto';
  }

  pick(kind: 'media' | 'doc' | 'audio') {
    this.attachOpen.set(false);
    const input = kind === 'media' ? this.mediaInput() : kind === 'doc' ? this.docInput() : this.audioInput();
    input?.nativeElement.click();
  }

  onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.attachFile(file, file.name);
  }

  /** Las imágenes pasan por la vista previa con comentario, como en WhatsApp. */
  private attachFile(file: File, filename: string) {
    if (!this.selected()) return;
    if (!file.type.startsWith('image/')) {
      this.uploadFile(file, filename);
      return;
    }
    this.revokePreview();
    this.attachOpen.set(false);
    this.emojiOpen.set(false);
    this.mediaPreview.set({ src: URL.createObjectURL(file), filename });
    this.uploadFile(file, filename);
    setTimeout(() => this.captionInput()?.nativeElement.focus());
  }

  /** Ctrl+V con una imagen en el portapapeles (captura, imagen copiada del navegador…). */
  onPaste(event: ClipboardEvent) {
    if (!this.selected() || this.contactModal()) return;
    const file = Array.from(event.clipboardData?.items ?? [])
      .find(i => i.kind === 'file' && i.type.startsWith('image/'))
      ?.getAsFile();
    if (!file) return; // Texto: pegado normal.
    event.preventDefault();
    const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*$/, '');
    this.attachFile(file, `imagen-${Date.now()}.${ext}`);
  }

  onDragOver(event: DragEvent) {
    if (!this.selected() || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    this.dragOver.set(true);
  }

  onDragLeave(event: DragEvent) {
    const section = event.currentTarget as HTMLElement;
    if (!section.contains(event.relatedTarget as Node | null)) this.dragOver.set(false);
  }

  onDrop(event: DragEvent) {
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (!this.selected() || !file) return;
    event.preventDefault();
    this.attachFile(file, file.name);
  }

  closeMediaPreview() {
    this.revokePreview();
    this.clearAttachment();
  }

  private revokePreview() {
    const pv = this.mediaPreview();
    if (pv) URL.revokeObjectURL(pv.src);
    this.mediaPreview.set(null);
  }

  private uploadFile(file: Blob, filename: string) {
    const seq = ++this.uploadSeq;
    this.uploading.set(true);
    const fd = new FormData();
    fd.append('file', file, filename);
    this.http.post<{ url: string; key: string; contentType: string; size: number }>(
      `${API}/upload?folder=whatsapp`, fd,
    ).subscribe({
      next: r => {
        if (seq !== this.uploadSeq) return;
        this.attachment.set({
          url: r.url,
          key: r.key,
          type: this.typeFromMime(r.contentType),
          mimeType: r.contentType,
          filename,
          size: r.size,
        });
        this.uploading.set(false);
      },
      error: err => {
        if (seq !== this.uploadSeq) return;
        this.uploading.set(false);
        this.revokePreview();
        this.toast.error(err.error?.message || 'No se pudo subir el archivo');
      },
    });
  }

  clearAttachment() {
    this.uploadSeq++;
    this.uploading.set(false);
    this.attachment.set(null);
  }

  attachIcon(type: MsgType) {
    if (type === 'video') return this.Video;
    if (type === 'audio' || type === 'voice') return this.Mic;
    return this.FileText;
  }

  private typeFromMime(mime: string): MsgType {
    if (mime.startsWith('image/')) return 'image';
    if (mime.startsWith('video/')) return 'video';
    if (mime.startsWith('audio/')) return 'audio';
    return 'document';
  }

  // ── Nota de voz ──

  /**
   * Formatos de grabación en orden de preferencia.
   *
   * El orden no es estético: WhatsApp Cloud API solo acepta aac, amr, mpeg,
   * mp4 y ogg-con-opus. `audio/webm` —que es lo que devuelve Chrome por
   * defecto— lo rechaza. Se pide el primero que el dispositivo soporte de
   * verdad y webm queda como último recurso, porque Messenger e Instagram sí
   * lo aceptan y es mejor eso que no poder grabar.
   */
  private static readonly FORMATOS_AUDIO = [
    'audio/ogg;codecs=opus',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/aac',
    'audio/webm;codecs=opus',
    'audio/webm',
  ];

  private mejorFormato(): string | undefined {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return undefined;
    return InboxComponent.FORMATOS_AUDIO.find(t => MediaRecorder.isTypeSupported(t));
  }

  private extensionDe(mime: string): string {
    if (mime.includes('ogg')) return 'ogg';
    if (mime.includes('mp4')) return 'm4a';
    if (mime.includes('aac')) return 'aac';
    return 'webm';
  }

  /**
   * Pulsar y mantener, como en WhatsApp.
   *
   * Antes esto era un `(click)`: en el WebView de Android una pulsación
   * larga dispara el gesto nativo de selección y el click no llega nunca, así
   * que mantener el botón pulsado no hacía absolutamente nada. Con
   * `pointerdown` se empieza al apoyar el dedo.
   */
  onMicDown(ev: PointerEvent) {
    // Evita que el WebView se quede con el gesto (selección de texto, lupa).
    ev.preventDefault();
    this.pulsadoEn = Date.now();
    this.manosLibres.set(false);
    void this.startRecording();
  }

  /**
   * Al soltar: si fue una pulsación larga se envía, y si fue un toque corto se
   * pasa a manos libres para no mandar una nota de medio segundo por error.
   */
  onMicUp() {
    // Un toque corto deja la grabación en marcha: se envía con el botón de la
    // barra. Así un dedo resbalado no manda una nota de medio segundo.
    if (Date.now() - this.pulsadoEn < InboxComponent.TOQUE_CORTO_MS) {
      this.manosLibres.set(true);
      return;
    }
    // Pulsación larga soltada antes de que el sistema concediera el micrófono:
    // no hay nada grabado, así que se descarta el flujo cuando llegue.
    if (this.arrancando) {
      this.soltadoAntesDeArrancar = true;
      return;
    }
    if (this.recording()) this.stopRecording();
  }

  /** El dedo se fue fuera del botón o el sistema se quedó el gesto: se descarta. */
  onMicCancel() {
    if (this.manosLibres()) return;
    if (this.arrancando) this.soltadoAntesDeArrancar = true;
    this.cancelRecording();
  }

  async startRecording() {
    if (this.recording() || this.arrancando) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.toast.error('Este dispositivo no permite grabar audio');
      return;
    }
    this.arrancando = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // El dedo pudo levantarse mientras el sistema pedía el permiso: sin esto
      // quedaría una grabación viva que nadie va a parar.
      if (this.soltadoAntesDeArrancar) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      this.stream = stream;
      this.audioChunks = [];
      const formato = this.mejorFormato();
      this.mediaRecorder = new MediaRecorder(stream, formato ? { mimeType: formato } : undefined);
      this.mediaRecorder.ondataavailable = e => { if (e.data.size > 0) this.audioChunks.push(e.data); };
      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || formato || 'audio/webm';
        const blob = new Blob(this.audioChunks, { type: mimeType });
        this.releaseStream();
        // Una nota de menos de medio segundo es un resbalón, no un mensaje.
        if (blob.size < 1024) {
          this.toast.error('La nota de voz salió vacía. Mantén pulsado más tiempo.');
          return;
        }
        this.uploadFile(blob, `nota-de-voz-${Date.now()}.${this.extensionDe(mimeType)}`);
      };
      this.mediaRecorder.start();
      this.recording.set(true);
      this.recordingSeconds.set(0);
      this.recordingTimer = setInterval(() => this.recordingSeconds.update(s => s + 1), 1000);
    } catch (err) {
      this.avisarFalloMicrofono(err);
    } finally {
      this.arrancando = false;
      this.soltadoAntesDeArrancar = false;
    }
  }

  /**
   * Un permiso denegado y un micrófono ocupado se arreglan de formas distintas;
   * decirlo ahorra el "no funciona" sin más datos.
   */
  private avisarFalloMicrofono(err: unknown) {
    const nombre = (err as { name?: string } | null)?.name ?? '';
    if (nombre === 'NotAllowedError' || nombre === 'SecurityError') {
      this.toast.error(
        this.platform.isNative
          ? 'Falta el permiso de micrófono. Actívalo en Ajustes › Aplicaciones › Maya CRM › Permisos.'
          : 'Falta el permiso de micrófono. Actívalo en el candado de la barra de direcciones.',
      );
      return;
    }
    if (nombre === 'NotFoundError') {
      this.toast.error('No se encontró ningún micrófono en este dispositivo');
      return;
    }
    this.toast.error('No se pudo acceder al micrófono');
  }

  stopRecording() {
    if (this.mediaRecorder?.state === 'recording') this.mediaRecorder.stop();
    this.recording.set(false);
    this.manosLibres.set(false);
    if (this.recordingTimer) { clearInterval(this.recordingTimer); this.recordingTimer = null; }
  }

  cancelRecording() {
    if (this.mediaRecorder) {
      this.mediaRecorder.onstop = null;
      this.mediaRecorder.ondataavailable = null;
      if (this.mediaRecorder.state === 'recording') this.mediaRecorder.stop();
    }
    this.releaseStream();
    this.recording.set(false);
    this.manosLibres.set(false);
    if (this.recordingTimer) { clearInterval(this.recordingTimer); this.recordingTimer = null; }
  }

  private releaseStream() {
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
  }

  private stopAllRecording() {
    if (this.mediaRecorder?.state === 'recording') {
      this.mediaRecorder.ondataavailable = null;
      this.mediaRecorder.onstop = null;
      this.mediaRecorder.stop();
    }
    this.releaseStream();
    if (this.recordingTimer) { clearInterval(this.recordingTimer); this.recordingTimer = null; }
    this.recording.set(false);
    this.manosLibres.set(false);
  }

  // ── Tiempo real ──

  /**
   * La bandeja no abre su propio websocket: escucha el compartido, que ya está
   * conectado desde el shell y alimenta también la insignia del menú.
   */
  private listenRealtime() {
    this.realtime.connect();

    this.realtime.messageNew$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(raw => {
      const msg = raw as unknown as Msg;
      if (msg.conversationId === this.selectedId()) {
        const temp = this.matchTemp(msg);
        if (temp) this.replaceTemp(temp, msg);
        else this.upsertMessage(msg);
        this.scrollToBottom();
        if (msg.direction === 'in') this.markRead(msg.conversationId);
      }
    });

    this.realtime.messageUpdated$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(raw => {
      const msg = raw as unknown as Msg;
      if (msg.conversationId !== this.selectedId()) return;
      const prev = this.messages().find(m => m._id === msg._id);
      this.upsertMessage(msg);
      if (msg.status === 'failed' && prev && prev.status !== 'failed' && msg.author === 'human')
        this.toast.error('El mensaje no pudo entregarse');
    });

    this.realtime.conversationUpdated$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(raw =>
      this.upsertConv(raw as unknown as Conv),
    );

    this.realtime.conversationRemoved$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(p =>
      this.removeConvs(p.ids),
    );

    // Cola del dispositivo (HU24): confirmado por el servidor, en cola o fallido.
    this.outbox.sent$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ item, message }) => {
      if (item.conversationId === this.selectedId()) this.replaceTemp(`${TEMP_PREFIX}${item.clientId}`, message as unknown as Msg);
    });
    this.outbox.changed$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(item => {
      if (item.state === 'failed') this.toast.error(item.error || 'No se pudo enviar el mensaje');
      if (item.conversationId !== this.selectedId()) return;
      const tempId = `${TEMP_PREFIX}${item.clientId}`;
      const prev = this.messages().find(m => m._id === tempId);
      if (item.state === 'queued' && prev?.status === 'pending')
        this.toast.info('Sin conexión: el mensaje se enviará al volver la red');
      this.messages.update(list => list.map(m => (m._id === tempId ? this.outboxBubble(item) : m)));
    });

    // Lo emitido con el socket caído se perdió: se recupera de la API.
    this.realtime.resync$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadConversations(false);
      this.syncMessages();
    });

    this.realtime.typing$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(p => {
      if (p.conversationId === this.selectedId()) this.typing.set(p.typing);
    });
  }

  private upsertConv(conv: Conv) {
    // El socket es por tenant: llegan los eventos de todas las cuentas conectadas.
    // Si hay una cuenta seleccionada, ignora los de las demás.
    const account = this.accountId();
    if (account && conv.accountId !== account) return;
    // Y cada bandeja solo muestra lo suyo: un WhatsApp no entra en Correos.
    if (conv.channel && (conv.channel === 'email') !== (this.box() === 'email')) return;
    const ch = this.channel();
    if (ch && conv.channel && conv.channel !== ch) return;
    this.conversations.update(list => {
      const next = list.some(c => c._id === conv._id)
        ? list.map(c => (c._id === conv._id ? { ...c, ...conv } : c))
        : [conv, ...list];
      return [...next].sort((a, b) => +new Date(b.lastMessageAt) - +new Date(a.lastMessageAt));
    });
  }

  private upsertMessage(msg: Msg) {
    this.messages.update(list =>
      list.some(m => m._id === msg._id)
        ? list.map(m => (m._id === msg._id ? msg : m))
        : [...list, msg],
    );
  }

  /** Trozos del fragmento con la búsqueda marcada (HU74). */
  matchParts(text: string) {
    return highlightParts(text, this.search());
  }

  /**
   * Lleva la vista al mensaje encontrado por la búsqueda y lo resalta (HU74).
   * Si no está entre lo cargado, trae páginas anteriores (hasta 10).
   */
  private jumpToMatch(convId: string, messageId: string, pages = 0) {
    if (this.selectedId() !== convId) return;
    if (this.messages().some(m => m._id === messageId)) {
      this.jumpTo = null;
      this.hitId.set(messageId);
      setTimeout(() => this.document.getElementById(`msg-${messageId}`)?.scrollIntoView({ block: 'center' }));
      if (this.hitTimer) clearTimeout(this.hitTimer);
      this.hitTimer = setTimeout(() => this.hitId.set(null), 2500);
      return;
    }
    const first = this.messages()[0];
    if (this.allLoaded || !first || pages >= 10) {
      this.jumpTo = null;
      this.scrollToBottom();
      this.toast.info('No se encontró el mensaje en el historial reciente del chat');
      return;
    }
    // Marca la carga para que el scroll del usuario no pida la misma página.
    this.loadingOlder.set(true);
    this.http
      .get<Msg[]>(`${API}/conversations/${convId}/messages?limit=50&before=${encodeURIComponent(first.at)}`)
      .subscribe({
        next: older => {
          this.loadingOlder.set(false);
          if (this.selectedId() !== convId) return;
          if (older.length < 50) this.allLoaded = true;
          if (older.length) {
            this.messages.update(list => {
              const known = new Set(list.map(m => m._id));
              return [...older.filter(m => !known.has(m._id)), ...list];
            });
          }
          this.jumpToMatch(convId, messageId, pages + 1);
        },
        error: () => {
          this.loadingOlder.set(false);
          this.jumpTo = null;
          this.toast.error('No se pudieron cargar los mensajes anteriores');
        },
      });
  }

  private scrollToBottom() {
    setTimeout(() => {
      const el = this.scroller()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  // ── Formato ──

  displayName(c: Conv) {
    return c.contactName?.trim() || this.contactHandle(c);
  }

  /** Identificador visible del contacto: el teléfono en WhatsApp, el canal en el resto. */
  contactHandle(c: Conv) {
    if (c.channel === 'whatsapp') return `+${c.contact}`;
    if (c.channel === 'email') return c.contact;
    if (c.channel === 'web') return 'Visitante web';
    return c.channel === 'messenger' ? 'Messenger' : 'Instagram DM';
  }

  /**
   * Conversaciones cuya foto no cargó. Las URLs de Meta llevan firma temporal:
   * si el contacto lleva días sin escribir, la suya puede haber caducado. En
   * vez de dejar el hueco roto se vuelve a las iniciales, y al siguiente
   * mensaje el servidor la refresca.
   */
  avatarRoto = signal<Set<string>>(new Set());

  marcarAvatarRoto(id: string) {
    this.avatarRoto.update(s => new Set(s).add(id));
  }

  // ── Correo ──

  /** "Re: <asunto>" sin encadenar "Re: Re:". */
  replySubject(subject?: string): string {
    const base = (subject ?? '').replace(/^\s*((re|rv|fw|fwd)\s*:\s*)+/i, '').trim();
    return base ? `Re: ${base}` : '';
  }

  /** El asunto se pinta en la burbuja solo cuando cambia respecto al anterior. */
  subjectChanged(m: Msg): boolean {
    const list = this.messages();
    const i = list.findIndex(x => x._id === m._id);
    const norm = (v?: string) => (v ?? '').replace(/^\s*((re|rv|fw|fwd)\s*:\s*)+/i, '').trim().toLowerCase();
    for (let j = i - 1; j >= 0; j--) {
      if (list[j].subject) return norm(list[j].subject) !== norm(m.subject);
    }
    return true;
  }

  composeOpen = signal(false);

  openCompose() { this.composeOpen.set(true); }

  /** El correo nuevo abre su conversación, como cualquier otra. */
  onComposed(conversationId: string) {
    this.composeOpen.set(false);
    this.loadAccounts();
    this.openById(conversationId);
  }

  initials(c: Conv) {
    const name = c.contactName?.trim();
    if (name) {
      return name.split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');
    }
    return c.contact.slice(-2);
  }

  shortTime(iso: string) {
    const d = new Date(iso);
    return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  }

  dayLabel(iso: string) {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Hoy';
    if (d.toDateString() === yesterday.toDateString()) return 'Ayer';
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  formatSeconds(s: number) {
    return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
  }

  formatSize(bytes?: number) {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  mapsUrl(m: Msg) {
    return `https://www.google.com/maps/search/?api=1&query=${m.latitude},${m.longitude}`;
  }
}
