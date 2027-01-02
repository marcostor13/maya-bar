import { PlatformAiNoticeComponent } from './platform-ai-notice';
import { Component, inject, signal, OnInit, HostListener } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import {
  LucideAngularModule, Bot, Plus, X, Trash2, Send, Upload, FileText, MessageSquare,
  Smartphone, Check, Sparkles, BookOpen, Phone, RefreshCw, Power, Pencil, FlaskConical,
  Paperclip, Copy, Instagram, Facebook, Settings, PhoneForwarded, Mail, ShoppingCart, CalendarDays, Wand2,
  MessageSquareOff,
} from 'lucide-angular';
import {
  AgentCalendarSection, agentCalendarPayload, blankAgentCalendar, normalizeAgentCalendar,
  type AgentCalendar,
} from './agent-calendar-section';
import { FormPageComponent, snapshotOf } from '../../shared/form-page';
import { AgentPlaygroundComponent } from './agent-playground';
import { PromptEditorComponent } from './prompt-editor';
import { environment } from '../../../environments/environment';
import { DialogFocusDirective } from '../../shared/dialog-focus';

const API = environment.apiUrl;

interface WaAccount {
  _id: string;
  label: string;
  provider: 'cloudapi';
  phoneNumber?: string;
  active: boolean;
}

interface IgAccount {
  _id: string;
  label: string;
  username?: string;
  active: boolean;
}

/** Buzón de correo conectado (Configuración → Correo electrónico). */
interface EmailAcc {
  _id: string;
  label: string;
  email: string;
  active: boolean;
}

interface MsAccount {
  _id: string;
  label: string;
  pageName?: string;
  username?: string;
  active: boolean;
}

type HandoffChannel = 'whatsapp' | 'email' | 'sms';

/** Destinatario del aviso de derivación: canal, a quién y desde qué cuenta. */
interface HandoffTarget {
  channel: HandoffChannel;
  to: string;
  accountId?: string;
}

interface Agent {
  _id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  provider: string;
  aiModel?: string;
  /** HU137: lo sencillo lo responde el modelo rápido; sin valor = encendido. */
  smartRouting?: boolean;
  temperature: number;
  maxTokens: number;
  /** HU11: espera para juntar mensajes seguidos (0–30 s); vacío = global. */
  replyDelaySeconds?: number | null;
  greeting?: string;
  fallbackMessage: string;
  ragEnabled: boolean;
  topK: number;
  accountIds: string[];
  instagramAccountIds: string[];
  messengerAccountIds: string[];
  emailAccountIds: string[];
  handoffEnabled: boolean;
  handoffTargets: HandoffTarget[];
  /** Lista anterior (solo WhatsApp): al editar se pasa a `handoffTargets`. */
  handoffNumbers: string[];
  handoffAccountId?: string;
  handoffInstructions?: string;
  handoffMessage: string;
  handoffTemplateName?: string;
  handoffTemplateLang?: string;
  /** Tienda WooCommerce que el agente consulta en vivo ('' = sin tienda). */
  storeUrl?: string;
  storeCartMode?: 'native' | 'multi';
  /** Anuncio de origen en los enlaces; `domains` es una web por línea (HU154). */
  adLinks: { enabled: boolean; campaign: string; domains: string };
  /** Agendamiento en Google Calendar / Outlook. */
  calendar: AgentCalendar;
  published: boolean;
}

interface ModelOption {
  id: string;
  label: string;
  note?: string;
  recommended?: boolean;
}

interface KDoc {
  _id: string;
  filename: string;
  status: 'processing' | 'ready' | 'error';
  chunkCount: number;
  charCount: number;
  error?: string;
}

interface AgentFile {
  _id: string;
  alias: string;
  name: string;
  filename: string;
  url: string;
  contentType?: string;
}

type Section = 'general' | 'prompt' | 'channels' | 'knowledge' | 'files' | 'store' | 'calendar' | 'handoff' | 'advanced';

/** Snippet de WooCommerce para el link de pago con varios productos. */
const CART_SNIPPET = `<?php
// Link de pago del agente IA: /?fc_pedido=ID:CANT,ID:CANT
add_action('wp_loaded', function () {
    if (empty($_GET['fc_pedido']) || is_admin() || !function_exists('WC') || !WC()->cart) return;

    if (WC()->session && !WC()->session->has_session()) {
        WC()->session->set_customer_session_cookie(true);
    }
    WC()->cart->empty_cart();

    $pares = explode(',', sanitize_text_field(wp_unslash($_GET['fc_pedido'])));
    foreach (array_slice($pares, 0, 20) as $par) {
        [$id, $cant] = array_pad(explode(':', $par), 2, 1);
        $id = absint($id);
        $cant = min(99, max(1, absint($cant)));
        $p = wc_get_product($id);
        if ($p && $p->is_purchasable() && $p->is_in_stock()) {
            WC()->cart->add_to_cart($id, $cant);
        }
    }
    $utm = array_intersect_key($_GET, array_flip(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']));
    wp_safe_redirect(add_query_arg(array_map('sanitize_text_field', $utm), wc_get_checkout_url()));
    exit;
}, 20);
`;

function blankAgent(): Agent {
  return {
    _id: '', name: '', description: '', systemPrompt: 'Eres un asistente amable y servicial. Responde de forma clara y breve.',
    provider: 'auto', aiModel: '', smartRouting: true, temperature: 0.4, maxTokens: 800, greeting: '',
    fallbackMessage: 'Lo siento, no tengo esa información en este momento.',
    ragEnabled: true, topK: 5, accountIds: [], instagramAccountIds: [], messengerAccountIds: [], emailAccountIds: [],
    handoffEnabled: false, handoffTargets: [], handoffNumbers: [], handoffAccountId: '', handoffInstructions: '',
    handoffMessage: 'Te comunico con una persona del equipo, en un momento te escriben por acá.',
    handoffTemplateName: '', handoffTemplateLang: 'es',
    storeUrl: '', storeCartMode: 'native',
    adLinks: { enabled: true, campaign: '', domains: '' },
    calendar: blankAgentCalendar(),
    published: false,
  };
}

interface AdLinksDto { enabled?: boolean; campaign?: string; domains?: string[] }

/** Los agentes anteriores a HU154 no traen el campo: va activado. */
function adLinksForm(a?: AdLinksDto): Agent['adLinks'] {
  return { enabled: a?.enabled !== false, campaign: a?.campaign ?? '', domains: (a?.domains ?? []).join('\n') };
}

@Component({
  selector: 'app-ai-agents',
  standalone: true,
  imports: [DialogFocusDirective, FormsModule, AgentPlaygroundComponent, PromptEditorComponent, LucideAngularModule, RouterLink, AgentCalendarSection, FormPageComponent, PlatformAiNoticeComponent],
  template: `
    <div class="page animate-fade-in">
      <div class="page-header">
        <div>
          <h1>Agentes IA</h1>
          <p class="page-sub">Crea asistentes que responden por WhatsApp, Instagram, Messenger y correo con tu conocimiento (RAG)</p>
        </div>
        <div class="header-actions">
          <a class="btn btn-secondary" routerLink="/ai-agents/generar">
            <lucide-icon [img]="Sparkles" [size]="16" [strokeWidth]="2.5"></lucide-icon>
            Generar con IA
          </a>
          <button class="btn btn-primary" (click)="openNew()">
            <lucide-icon [img]="Plus" [size]="16" [strokeWidth]="2.5"></lucide-icon>
            Nuevo agente
          </button>
        </div>
      </div>

      @if (loading()) {
        <div class="grid">
          @for (i of [1,2,3]; track i) { <div class="skeleton-card"></div> }
        </div>
      } @else if (agents().length === 0) {
        <div class="empty-state card">
          <lucide-icon [img]="Bot" [size]="44" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
          <p>Aún no tienes agentes. Crea el primero para empezar a responder automáticamente.</p>
          <button class="btn btn-primary" (click)="openNew()">
            <lucide-icon [img]="Plus" [size]="16" [strokeWidth]="2.5"></lucide-icon>
            Nuevo agente
          </button>
        </div>
      } @else {
        <div class="grid">
          @for (a of agents(); track a._id) {
            <div class="agent-card card">
              <div class="agent-card-top">
                <div class="agent-avatar"><lucide-icon [img]="Bot" [size]="22" [strokeWidth]="2"></lucide-icon></div>
                <span class="badge" [class.badge-success]="a.published" [class.badge-muted]="!a.published">
                  {{ a.published ? 'Publicado' : 'Borrador' }}
                </span>
              </div>
              <h3>{{ a.name }}</h3>
              <p class="agent-desc">{{ a.description || a.systemPrompt }}</p>
              <div class="agent-meta">
                @if (a.accountIds.length > 0) {
                  <span class="meta-pill"><lucide-icon [img]="Smartphone" [size]="13"></lucide-icon> {{ a.accountIds.length }} WhatsApp</span>
                }
                @if (a.instagramAccountIds.length > 0) {
                  <span class="meta-pill"><lucide-icon [img]="Instagram" [size]="13"></lucide-icon> {{ a.instagramAccountIds.length }} Instagram</span>
                }
                @if (a.messengerAccountIds.length > 0) {
                  <span class="meta-pill"><lucide-icon [img]="Facebook" [size]="13"></lucide-icon> {{ a.messengerAccountIds.length }} Messenger</span>
                }
                @if (emailCount(a) > 0) {
                  <span class="meta-pill"><lucide-icon [img]="Mail" [size]="13"></lucide-icon> {{ emailCount(a) }} Correo</span>
                }
                @if (a.accountIds.length === 0 && a.instagramAccountIds.length === 0 && a.messengerAccountIds.length === 0 && emailCount(a) === 0) {
                  <span class="meta-pill">Sin canales</span>
                }
                @if (a.ragEnabled) {
                  <span class="meta-pill"><lucide-icon [img]="BookOpen" [size]="13"></lucide-icon> RAG</span>
                }
              </div>
              <div class="agent-card-actions">
                <button class="btn btn-sm btn-secondary" (click)="openPlayground(a)" [attr.aria-label]="'Probar ' + a.name">
                  <lucide-icon [img]="FlaskConical" [size]="14" [strokeWidth]="2.5"></lucide-icon> Probar
                </button>
                <a class="btn btn-sm btn-secondary" [routerLink]="['/ai-agents', a._id, 'mejoras']" title="Mejorar con las conversaciones reales" [attr.aria-label]="'Mejorar ' + a.name">
                  <lucide-icon [img]="Wand2" [size]="14" [strokeWidth]="2.5"></lucide-icon> Mejorar
                </a>
                <button class="btn btn-sm btn-secondary" (click)="openEdit(a)" [attr.aria-label]="'Editar ' + a.name">
                  <lucide-icon [img]="Pencil" [size]="14" [strokeWidth]="2.5"></lucide-icon> Editar
                </button>
                <button class="btn btn-sm btn-ghost btn-remove" (click)="remove(a)" [attr.aria-label]="'Eliminar ' + a.name">
                  <lucide-icon [img]="Trash2" [size]="14" [strokeWidth]="2.5"></lucide-icon> Eliminar
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>

    <!-- ───────── Editor Drawer ───────── -->
    @if (drawerOpen()) {
      <app-form-page
        [title]="form._id ? 'Editar agente' : 'Nuevo agente'"
        subtitle="Configura cómo piensa y responde tu asistente."
        backLabel="Agentes IA"
        [urlKey]="form._id || 'nuevo'"
        [dirty]="isDirty()"
        (closed)="closeDrawer()">
        <ng-container formActions>
          <label class="publish-toggle">
            <input type="checkbox" [(ngModel)]="form.published" />
            <span><lucide-icon [img]="Power" [size]="14" [strokeWidth]="2.5"></lucide-icon> Publicado</span>
          </label>
          <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="save()">
            {{ saving() ? 'Guardando…' : (form._id ? 'Guardar cambios' : 'Crear agente') }}
          </button>
        </ng-container>

          <div class="editor-grid">
          <div class="editor-main">
          <div class="tabs" role="tablist" aria-label="Secciones del agente" (keydown)="onTabKey($event)">
            @for (t of sections; track t.key) {
              <button type="button" class="tab" role="tab" [id]="'agent-tab-' + t.key" aria-controls="agent-panel"
                [attr.aria-selected]="section() === t.key" [tabindex]="section() === t.key ? 0 : -1"
                [class.active]="section() === t.key" (click)="section.set(t.key)">
                <lucide-icon [img]="t.icon" [size]="15" [strokeWidth]="2.5"></lucide-icon> {{ t.label }}
              </button>
            }
          </div>

          <div class="editor-body" id="agent-panel" role="tabpanel" [attr.aria-labelledby]="'agent-tab-' + section()">
            <!-- GENERAL -->
            @if (section() === 'general') {
              <div class="field">
                <label for="ai-agents-campo-1" class="field-label">Nombre *</label>
                <input id="ai-agents-campo-1" class="input" [(ngModel)]="form.name" placeholder="Ej: Asistente de Reservas" />
              </div>
              <div class="field">
                <label for="ai-agents-campo-2" class="field-label">Descripción</label>
                <input id="ai-agents-campo-2" class="input" [(ngModel)]="form.description" placeholder="Breve descripción interna" />
              </div>
              <div class="field">
                <label for="ai-agents-campo-4" class="field-label">Mensaje de saludo (opcional)</label>
                <input id="ai-agents-campo-4" class="input" [(ngModel)]="form.greeting" placeholder="¡Hola! ¿En qué puedo ayudarte?" />
              </div>
              <div class="field">
                <label for="ai-agents-campo-5" class="field-label">Mensaje de respaldo</label>
                <input id="ai-agents-campo-5" class="input" [(ngModel)]="form.fallbackMessage" placeholder="Cuando no encuentra respuesta" />
              </div>
            }

            <!-- INSTRUCCIONES -->
            @if (section() === 'prompt') {
              <app-prompt-editor [value]="form.systemPrompt" (valueChange)="form.systemPrompt = $event"
                [files]="agentFiles()" [filesReady]="filesReady()" />
              @if (form._id) {
                <p class="field-hint prompt-history">Cada vez que guardas se conserva el texto anterior.
                  <a [href]="'/ai-agents/' + form._id + '/mejoras'" (click)="openVersions($event)">Ver y recuperar versiones</a></p>
              }
            }

            <!-- CANALES -->
            @if (section() === 'channels') {
              <p class="field-hint" style="margin-bottom:16px">
                Las cuentas de WhatsApp, Instagram, Messenger y correo se conectan desde <strong>Configuración</strong> y quedan disponibles para todos los agentes (y para campañas). Acá solo elegís por cuáles responde este agente.
              </p>

              <p class="channel-group-title">
                <lucide-icon [img]="Smartphone" [size]="14"></lucide-icon> WhatsApp
              </p>
              @if (accounts().length === 0) {
                <div class="inline-empty">
                  <lucide-icon [img]="Smartphone" [size]="28" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                  <p>No hay cuentas de WhatsApp configuradas.</p>
                  <a class="btn btn-sm btn-secondary" routerLink="/settings/whatsapp">
                    <lucide-icon [img]="Settings" [size]="14"></lucide-icon> Ir a Configuración
                  </a>
                </div>
              } @else {
                <p class="field-hint" style="margin-bottom:12px">Selecciona por qué números responderá este agente.</p>
                @for (acc of accounts(); track acc._id) {
                  <label class="account-row" [class.selected]="form.accountIds.includes(acc._id)">
                    <input type="checkbox" [checked]="form.accountIds.includes(acc._id)" (change)="toggleAccount(acc._id)" />
                    <div class="account-info">
                      <span class="account-label">{{ acc.label }}</span>
                      <span class="account-sub">
                        Cloud API{{ acc.phoneNumber ? ' · ' + acc.phoneNumber : '' }}
                      </span>
                    </div>
                    @if (!acc.active) { <span class="badge badge-muted">Inactiva</span> }
                  </label>
                }
                <a class="btn btn-sm btn-ghost" style="margin-top:8px" routerLink="/settings/whatsapp">
                  <lucide-icon [img]="Settings" [size]="14"></lucide-icon> Gestionar cuentas en Configuración
                </a>
              }

              <p class="channel-group-title" style="margin-top:24px">
                <lucide-icon [img]="Instagram" [size]="14"></lucide-icon> Instagram (DM)
              </p>
              @if (igAccounts().length === 0) {
                <div class="inline-empty">
                  <lucide-icon [img]="Instagram" [size]="28" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                  <p>No hay cuentas de Instagram configuradas.</p>
                  <a class="btn btn-sm btn-secondary" routerLink="/settings/instagram">
                    <lucide-icon [img]="Settings" [size]="14"></lucide-icon> Ir a Configuración
                  </a>
                </div>
              } @else {
                <p class="field-hint" style="margin-bottom:12px">Selecciona por qué cuentas de Instagram responderá este agente.</p>
                @for (acc of igAccounts(); track acc._id) {
                  <label class="account-row" [class.selected]="form.instagramAccountIds.includes(acc._id)">
                    <input type="checkbox" [checked]="form.instagramAccountIds.includes(acc._id)" (change)="toggleIgAccount(acc._id)" />
                    <div class="account-info">
                      <span class="account-label">{{ acc.label }}</span>
                      <span class="account-sub">{{ acc.username ? '@' + acc.username : 'Instagram Messaging' }}</span>
                    </div>
                    @if (!acc.active) { <span class="badge badge-muted">Inactiva</span> }
                  </label>
                }
                <a class="btn btn-sm btn-ghost" style="margin-top:8px" routerLink="/settings/instagram">
                  <lucide-icon [img]="Settings" [size]="14"></lucide-icon> Gestionar cuentas en Configuración
                </a>
              }

              <p class="channel-group-title" style="margin-top:24px">
                <lucide-icon [img]="Facebook" [size]="14"></lucide-icon> Messenger
              </p>
              @if (msAccounts().length === 0) {
                <div class="inline-empty">
                  <lucide-icon [img]="Facebook" [size]="28" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                  <p>No hay páginas de Facebook configuradas.</p>
                  <a class="btn btn-sm btn-secondary" routerLink="/settings/messenger">
                    <lucide-icon [img]="Settings" [size]="14"></lucide-icon> Ir a Configuración
                  </a>
                </div>
              } @else {
                <p class="field-hint" style="margin-bottom:12px">Selecciona por qué páginas de Facebook responderá este agente.</p>
                @for (acc of msAccounts(); track acc._id) {
                  <label class="account-row" [class.selected]="form.messengerAccountIds.includes(acc._id)">
                    <input type="checkbox" [checked]="form.messengerAccountIds.includes(acc._id)" (change)="toggleMsAccount(acc._id)" />
                    <div class="account-info">
                      <span class="account-label">{{ acc.label }}</span>
                      <span class="account-sub">{{ acc.username ? '@' + acc.username : (acc.pageName || 'Messenger') }}</span>
                    </div>
                    @if (!acc.active) { <span class="badge badge-muted">Inactiva</span> }
                  </label>
                }
                <a class="btn btn-sm btn-ghost" style="margin-top:8px" routerLink="/settings/messenger">
                  <lucide-icon [img]="Settings" [size]="14"></lucide-icon> Gestionar cuentas en Configuración
                </a>
              }

              <p class="channel-group-title" style="margin-top:24px">
                <lucide-icon [img]="Mail" [size]="14"></lucide-icon> Correo electrónico
              </p>
              @if (emailAccounts().length === 0) {
                <div class="inline-empty">
                  <lucide-icon [img]="Mail" [size]="28" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                  <p>No hay buzones de correo conectados.</p>
                  <a class="btn btn-sm btn-secondary" routerLink="/settings/correo">
                    <lucide-icon [img]="Settings" [size]="14"></lucide-icon> Ir a Configuración
                  </a>
                </div>
              } @else {
                <p class="field-hint" style="margin-bottom:12px">El agente leerá los correos que lleguen a estos buzones y los responderá por correo. Nunca contesta boletines, rebotes ni respuestas automáticas.</p>
                @for (acc of emailAccounts(); track acc._id) {
                  <label class="account-row" [class.selected]="form.emailAccountIds.includes(acc._id)">
                    <input type="checkbox" [checked]="form.emailAccountIds.includes(acc._id)" (change)="toggleEmailAccount(acc._id)" />
                    <div class="account-info">
                      <span class="account-label">{{ acc.label }}</span>
                      <span class="account-sub">{{ acc.email }}</span>
                    </div>
                    @if (!acc.active) { <span class="badge badge-muted">Pausado</span> }
                  </label>
                }
              }
            }

            <!-- CONOCIMIENTO -->
            @if (section() === 'knowledge') {
              <div class="field" style="flex-direction:row;align-items:center;justify-content:space-between">
                <div>
                  <label class="field-label" style="margin:0">Base de conocimiento (RAG)</label>
                  <span class="field-hint">El agente buscará en estos documentos antes de responder.</span>
                </div>
                <label class="switch">
                  <input type="checkbox" aria-label="Usar la base de conocimiento" [(ngModel)]="form.ragEnabled" />
                  <span class="slider"></span>
                </label>
              </div>

              @if (!form._id) {
                <div class="inline-empty">
                  <lucide-icon [img]="BookOpen" [size]="28" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                  <p>Guarda el agente primero para subir documentos.</p>
                </div>
              } @else {
                <label class="upload-zone" [class.uploading]="uploading()">
                  <input type="file" accept=".pdf,.txt,.md,.csv,.json" (change)="onFile($event)" class="sr-only" [disabled]="uploading()" />
                  <lucide-icon [img]="Upload" [size]="22" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                  <span class="upload-label">{{ uploading() ? 'Subiendo…' : 'Subir documento' }}</span>
                  <span class="upload-hint">PDF, TXT, MD, CSV o JSON · hasta 20 MB</span>
                </label>

                @if (docs().length > 0) {
                  <div class="doc-list">
                    @for (d of docs(); track d._id) {
                      <div class="doc-row">
                        <lucide-icon [img]="FileText" [size]="18" [strokeWidth]="2" style="color:var(--color-brand)"></lucide-icon>
                        <div class="doc-info">
                          <span class="doc-name">{{ d.filename }}</span>
                          <span class="doc-meta">
                            @if (d.status === 'ready') { {{ d.chunkCount }} fragmentos · {{ kchars(d.charCount) }}k caracteres }
                            @else if (d.status === 'processing') { <span class="proc">Procesando…</span> }
                            @else { <span class="err">Error: {{ d.error }}</span> }
                          </span>
                        </div>
                        <button class="btn btn-icon btn-ghost btn-sm" (click)="deleteDoc(d)" title="Eliminar">
                          <lucide-icon [img]="Trash2" [size]="14" style="color:var(--color-error-text)"></lucide-icon>
                        </button>
                      </div>
                    }
                  </div>
                  <button class="btn btn-sm btn-ghost" (click)="loadDocs(form._id)">
                    <lucide-icon [img]="RefreshCw" [size]="13"></lucide-icon> Actualizar estado
                  </button>
                }
              }
            }

            <!-- ARCHIVOS -->
            @if (section() === 'files') {
              <p class="field-hint" style="margin-bottom:16px">
                Sube archivos que el agente podrá enviar por WhatsApp cuando sea relevante.
                En «Instrucciones» usa <code>{{ exampleToken }}</code> para indicar cuándo enviarlos.
              </p>

              @if (!form._id) {
                <div class="inline-empty">
                  <lucide-icon [img]="Paperclip" [size]="28" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                  <p>Guarda el agente primero para subir archivos.</p>
                </div>
              } @else {
                <div class="file-upload-form">
                  <div class="field-row">
                    <div class="field">
                      <label for="ai-agents-campo-6" class="field-label">Alias * <span class="field-hint" style="display:inline">(sin espacios)</span></label>
                      <input id="ai-agents-campo-6" class="input" [(ngModel)]="newFileAlias" (ngModelChange)="sanitizeAlias()"
                        placeholder="ej: menu, horarios, carta" />
                    </div>
                    <div class="field">
                      <label for="ai-agents-campo-7" class="field-label">Nombre descriptivo *</label>
                      <input id="ai-agents-campo-7" class="input" [(ngModel)]="newFileName" placeholder="ej: Carta del restaurante" />
                    </div>
                  </div>
                  <label class="upload-zone" [class.uploading]="uploadingFile()">
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png,.mp4,.webp,image/*,video/*" (change)="onAgentFile($event)" class="sr-only" [disabled]="uploadingFile()" />
                    <lucide-icon [img]="Paperclip" [size]="22" [strokeWidth]="1.5" style="color:var(--color-text-muted)"></lucide-icon>
                    <span class="upload-label">{{ uploadingFile() ? 'Subiendo…' : 'Seleccionar archivo' }}</span>
                    <span class="upload-hint">PDF, imágenes, videos · hasta 20 MB</span>
                  </label>
                </div>

                @if (agentFiles().length > 0) {
                  <div class="doc-list" style="margin-top:16px">
                    @for (f of agentFiles(); track f._id) {
                      <div class="doc-row">
                        <lucide-icon [img]="Paperclip" [size]="18" [strokeWidth]="2" style="color:var(--color-brand)"></lucide-icon>
                        <div class="doc-info">
                          <span class="doc-name">{{ f.name }}</span>
                          <span class="doc-meta">
                            <code class="alias-code">{{ fileToken(f.alias) }}</code>
                            · {{ f.filename }}
                          </span>
                        </div>
                        <button class="btn btn-icon btn-ghost btn-sm" (click)="copyToken(f.alias)" title="Copiar token">
                          <lucide-icon [img]="Copy" [size]="13" style="color:var(--color-text-muted)"></lucide-icon>
                        </button>
                        <button class="btn btn-icon btn-ghost btn-sm" (click)="deleteAgentFile(f)" title="Eliminar">
                          <lucide-icon [img]="Trash2" [size]="14" style="color:var(--color-error-text)"></lucide-icon>
                        </button>
                      </div>
                    }
                  </div>
                }
              }
            }

            <!-- DERIVACIÓN A UN AGENTE HUMANO -->
            @if (section() === 'handoff') {
              <div class="field" style="flex-direction:row;align-items:center;justify-content:space-between">
                <div>
                  <label class="field-label" style="margin:0">Derivar a una persona</label>
                  <span class="field-hint">El agente avisa a tu equipo por WhatsApp, correo o SMS, apaga la respuesta automática y la persona termina el chat desde la bandeja.</span>
                </div>
                <label class="switch">
                  <input type="checkbox" aria-label="Derivar a una persona" [(ngModel)]="form.handoffEnabled" />
                  <span class="slider"></span>
                </label>
              </div>

              @if (form.handoffEnabled) {
                <div class="field">
                  <label for="ai-agents-campo-8" class="field-label">Quién recibe el aviso *</label>
                  <div class="target-add">
                    <select id="ai-agents-campo-8" class="select" [(ngModel)]="newTarget.channel" (ngModelChange)="newTarget.accountId = ''" aria-label="Canal del aviso">
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email">Correo</option>
                      <option value="sms">SMS</option>
                    </select>
                    <input class="input" [(ngModel)]="newTarget.to"
                      [type]="newTarget.channel === 'email' ? 'email' : 'tel'"
                      [placeholder]="newTarget.channel === 'email' ? 'persona@tunegocio.com' : '51999888777 (código de país, sin +)'"
                      (keydown.enter)="addHandoffTarget(); $event.preventDefault()" />
                    @if (newTarget.channel !== 'sms') {
                      <select class="select" [(ngModel)]="newTarget.accountId" aria-label="Cuenta desde la que sale el aviso">
                        <option value="">{{ newTarget.channel === 'email' ? 'Automático (buzón predeterminado)' : 'Automático (la del chat o la predeterminada)' }}</option>
                        @if (newTarget.channel === 'whatsapp') {
                          @for (acc of accounts(); track acc._id) {
                            <option [value]="acc._id">{{ acc.label }}{{ acc.phoneNumber ? ' · ' + acc.phoneNumber : '' }}</option>
                          }
                        } @else {
                          @for (acc of emailAccounts(); track acc._id) {
                            <option [value]="acc._id">{{ acc.label }} · {{ acc.email }}</option>
                          }
                        }
                      </select>
                    }
                    <button type="button" class="btn btn-secondary" (click)="addHandoffTarget()">
                      <lucide-icon [img]="Plus" [size]="15" [strokeWidth]="2.5"></lucide-icon> Agregar
                    </button>
                  </div>
                  <span class="field-hint">
                    @switch (newTarget.channel) {
                      @case ('email') { Recibe un correo con el motivo y el enlace al chat. Sale del buzón que elijas; si no tienes ninguno conectado, sale con el remitente de Maya. }
                      @case ('sms') { Recibe un SMS corto con el cliente, el motivo y el enlace. Sale por el proveedor de Configuración → SMS. }
                      @default { Formato internacional sin “+”. Recibe un WhatsApp con el motivo y el enlace al chat, desde la cuenta que elijas. }
                    }
                  </span>
                  @if (form.handoffTargets.length > 0) {
                    <div class="number-list">
                      @for (t of form.handoffTargets; track t.channel + t.to) {
                        <span class="number-chip">
                          <lucide-icon [img]="targetIcon(t)" [size]="13" [strokeWidth]="2.4"></lucide-icon>
                          {{ targetText(t) }}
                          @if (targetAccount(t); as acc) { <span class="chip-sub">desde {{ acc }}</span> }
                          <button type="button" class="chip-x" (click)="removeHandoffTarget(t)" aria-label="Quitar destinatario">
                            <lucide-icon [img]="X" [size]="13" [strokeWidth]="2.6"></lucide-icon>
                          </button>
                        </span>
                      }
                    </div>
                  } @else {
                    <span class="field-hint" style="color:var(--color-error-text)">Sin destinatarios el agente derivará el chat, pero nadie recibirá el aviso.</span>
                  }
                </div>

                <div class="field">
                  <label for="ai-agents-campo-9" class="field-label">Cuándo debe derivar</label>
                  <textarea id="ai-agents-campo-9" class="textarea" [(ngModel)]="form.handoffInstructions" rows="3"
                    placeholder="Ej: el cliente pide hablar con una persona, hay un reclamo, quiere cancelar una reserva o pide un descuento especial."></textarea>
                  <span class="field-hint">Se agrega a sus instrucciones. El agente también puede usar el token <code>{{ handoffToken }}</code> por su cuenta.</span>
                </div>

                <div class="field">
                  <label for="ai-agents-campo-10" class="field-label">Mensaje al cliente al derivar</label>
                  <textarea id="ai-agents-campo-10" class="textarea" [(ngModel)]="form.handoffMessage" rows="2"
                    placeholder="Te comunico con una persona del equipo…"></textarea>
                  <span class="field-hint">Se envía solo si el agente deriva sin escribir nada.</span>
                </div>

                <div class="field-row">
                  <div class="field">
                    <label for="ai-agents-campo-11" class="field-label">Plantilla Cloud API (opcional)</label>
                    <input id="ai-agents-campo-11" class="input" [(ngModel)]="form.handoffTemplateName" placeholder="nombre_de_la_plantilla" />
                    <span class="field-hint">Solo avisos por WhatsApp con Cloud API: hace falta si el número del equipo no escribió al negocio en las últimas 24 h. Debe tener 3 variables: cliente, motivo y enlace.</span>
                  </div>
                  <div class="field">
                    <label for="ai-agents-campo-12" class="field-label">Idioma de la plantilla</label>
                    <input id="ai-agents-campo-12" class="input" [(ngModel)]="form.handoffTemplateLang" placeholder="es" />
                  </div>
                </div>
              }
            }

            <!-- TIENDA -->
            @if (section() === 'store') {
              <p class="field-hint" style="margin-bottom:16px">
                Conecta una tienda WooCommerce y el agente consultará en vivo el precio, el stock y la foto de cada producto,
                y podrá enviar el link de pago con el pedido cargado. Usa la API pública de la tienda: no hacen falta claves.
              </p>
              <div class="field">
                <label for="ai-agents-campo-13" class="field-label">URL de la tienda</label>
                <input id="ai-agents-campo-13" class="input" [(ngModel)]="form.storeUrl" placeholder="https://mitienda.com" />
                <span class="field-hint">Déjala vacía para que el agente no consulte ninguna tienda.</span>
              </div>
              @if (form.storeUrl?.trim()) {
                <div class="field">
                  <label for="ai-agents-campo-14" class="field-label">Link de pago</label>
                  <select id="ai-agents-campo-14" class="select" [(ngModel)]="form.storeCartMode">
                    <option value="native">Un producto por link (funciona en cualquier WooCommerce)</option>
                    <option value="multi">Varios productos en un link (requiere el snippet en la tienda)</option>
                  </select>
                  @if (form.storeCartMode === 'multi') {
                    <span class="field-hint">
                      La tienda debe tener instalado el snippet que atiende <span class="alias-code">?fc_pedido=ID:CANT,ID:CANT</span>:
                      vacía el carrito, carga esos productos y abre el checkout. Sin él, el link no carga nada.
                      Si lo instalaste antes de enero de 2027, cópialo de nuevo: el anterior no le pasa a tu tienda el anuncio de origen.
                    </span>
                    <button type="button" class="btn btn-sm btn-secondary" style="align-self:flex-start;margin-top:8px" (click)="copyCartSnippet()">
                      <lucide-icon [img]="Copy" [size]="14" [strokeWidth]="2"></lucide-icon> Copiar snippet de WordPress
                    </button>
                  }
                </div>
                <p class="field-hint">
                  Herramientas que recibe el agente: buscar_producto, enviar_foto_producto, generar_link_pago
                  @if (form.handoffEnabled) { y derivar_a_humano }. Explícale en «Instrucciones» cuándo usarlas.
                </p>
              }

              <h3 class="ad-links-title">Origen del anuncio en los enlaces</h3>
              <label class="ad-links-toggle">
                <input type="checkbox" [(ngModel)]="form.adLinks.enabled" />
                <span>Agregar el anuncio al enlace</span>
              </label>
              <p class="field-hint">
                Si el cliente llegó al chat desde un anuncio de WhatsApp, Instagram o Messenger en los últimos 30 días, los enlaces que
                envía el agente llevan el número de ese anuncio (<span class="alias-code">utm_content</span>). Así tu web sabe qué anuncio trajo la compra.
              </p>
              @if (form.adLinks.enabled) {
                <div class="field">
                  <label for="ai-agents-ad-campaign" class="field-label">Nombre de la campaña (opcional)</label>
                  <input id="ai-agents-ad-campaign" class="input" maxlength="80" [(ngModel)]="form.adLinks.campaign" placeholder="anuncios-meta" />
                  <span class="field-hint">Aparece como <span class="alias-code">utm_campaign</span> en tu analítica. Letras, números, espacios, puntos y guiones.</span>
                </div>
                <div class="field">
                  <label for="ai-agents-ad-domains" class="field-label">Otras webs tuyas (opcional)</label>
                  <textarea id="ai-agents-ad-domains" class="textarea" rows="3" [(ngModel)]="form.adLinks.domains" placeholder="mireserva.com"></textarea>
                  <span class="field-hint">Una por línea, 10 como máximo. La tienda de arriba ya está incluida. Los enlaces a cualquier otra web no se tocan.</span>
                </div>
              }
            }

            <!-- AGENDA -->
            @if (section() === 'calendar') {
              <app-agent-calendar-section [(config)]="form.calendar" [provider]="form.provider" />
            }

            <!-- AVANZADO -->
            @if (section() === 'advanced') {
              <app-platform-ai-notice />
              <div class="field">
                <label for="ai-agents-campo-15" class="field-label">Proveedor de IA</label>
                <select id="ai-agents-campo-15" class="select" [(ngModel)]="form.provider" (ngModelChange)="onProviderChange($event)">
                  <option value="auto">Automático</option>
                  <option value="openai">OpenAI</option>
                  <option value="claude">Claude (Anthropic)</option>
                  <option value="deepseek">DeepSeek</option>
                  <option value="gemini">Gemini (Google)</option>
                </select>
              </div>
              <div class="field">
                <label class="field-label">Modelo</label>
                @if (form.provider === 'auto') {
                  <p class="field-hint">Elige un proveedor para ver sus modelos. En automático se usa el primero que tenga API key configurada, con su modelo predeterminado.</p>
                } @else if (modelsLoading()) {
                  <p class="field-hint">Consultando los modelos disponibles…</p>
                } @else {
                  <select class="select" aria-label="Modelo" [(ngModel)]="form.aiModel" (ngModelChange)="onModelChange($event)">
                    <option value="">Predeterminado del proveedor</option>
                    @for (m of models(); track m.id) {
                      <option [value]="m.id">{{ m.label }}{{ m.recommended ? ' — recomendado' : '' }}</option>
                    }
                    <option value="__custom">Otro (escribir el id)…</option>
                  </select>
                  @if (customModel()) {
                    <input class="input" style="margin-top: 10px;" [(ngModel)]="form.aiModel"
                           placeholder="Id exacto del modelo, ej. gpt-5.4-mini" />
                  }
                  @if (selectedModelNote(); as note) {
                    <p class="field-hint">{{ note }}</p>
                  }
                  @if (modelsSource() === 'catalog') {
                    <p class="field-hint">No se pudo consultar el listado del proveedor (falta la API key o no responde): se muestran los modelos sugeridos.</p>
                  }
                }
              </div>
              @if (form.provider === 'claude' || form.provider === 'auto') {
                <div class="field" style="flex-direction:row;align-items:center;justify-content:space-between;gap:16px">
                  <div>
                    <label class="field-label" style="margin:0" for="smart-routing">Ahorro inteligente</label>
                    <span class="field-hint">Un modelo rápido de Claude responde lo sencillo (precios, horarios, saludos). Lo delicado (salud, reclamos, compras) lo responde el modelo que elegiste.</span>
                  </div>
                  <label class="switch">
                    <input id="smart-routing" type="checkbox" [(ngModel)]="form.smartRouting" />
                    <span class="slider"></span>
                  </label>
                </div>
              }
              <div class="field-row">
                <div class="field">
                  <label for="ai-agents-campo-16" class="field-label">Temperatura: {{ form.temperature }}</label>
                  <input id="ai-agents-campo-16" type="range" min="0" max="1" step="0.1" [(ngModel)]="form.temperature" />
                </div>
                <div class="field">
                  <label for="ai-agents-campo-17" class="field-label">Máx. tokens</label>
                  <input id="ai-agents-campo-17" class="input" type="number" [(ngModel)]="form.maxTokens" min="100" max="4000" />
                </div>
              </div>
              <div class="field">
                <label for="ai-agents-campo-18" class="field-label">Fragmentos a recuperar (topK)</label>
                <input id="ai-agents-campo-18" class="input" type="number" [(ngModel)]="form.topK" min="1" max="15" />
              </div>
              <div class="field">
                <label class="field-label" for="reply-delay">Espera antes de responder (segundos)</label>
                <input id="reply-delay" class="input" type="number" [(ngModel)]="form.replyDelaySeconds"
                       min="0" max="30" step="1" placeholder="6 (por defecto)" />
                <p class="field-hint">Si el cliente manda varios mensajes seguidos, el agente espera este tiempo desde el último y responde a todos juntos. Vacío: valor por defecto de la plataforma.</p>
              </div>
            }

          </div>
          </div>
          <aside class="live" aria-labelledby="agent-live-title">
            <h2 id="agent-live-title"><lucide-icon [img]="FlaskConical" [size]="16" [strokeWidth]="2.5"></lucide-icon> Prueba en vivo</h2>
            @if (form._id) {
              <app-agent-playground [agentId]="form._id" [greeting]="form.greeting || ''" [stale]="isDirty()" (saveRequested)="save()" />
            } @else {
              <p class="live-empty">Crea el agente y podrás conversar con él aquí mientras lo ajustas.</p>
            }
          </aside>
          </div>
      </app-form-page>
    }

    <!-- ───────── Playground Drawer ───────── -->
    @if (playgroundAgent()) {
      <div class="overlay" (click)="closePlayground()" role="dialog" aria-modal="true" aria-labelledby="dlg-ai-agents-1" appDialogFocus (dialogEscape)="closePlayground()">
        <aside class="drawer" (click)="$event.stopPropagation()">
          <div class="drawer-header">
            <div class="drawer-title-group">
              <h2 id="dlg-ai-agents-1"><lucide-icon [img]="FlaskConical" [size]="20" [strokeWidth]="2.5"></lucide-icon> Probar: {{ playgroundAgent()!.name }}</h2>
              <p class="subtitle">Conversa con el agente antes de publicarlo.</p>
            </div>
            <div class="header-right">
              <button class="btn btn-ghost btn-icon" (click)="closePlayground()" aria-label="Cerrar">
                <lucide-icon [img]="X" [size]="20" [strokeWidth]="2.5"></lucide-icon>
              </button>
            </div>
          </div>

          <app-agent-playground [agentId]="playgroundAgent()!._id!" [greeting]="playgroundAgent()!.greeting || ''" />
        </aside>
      </div>
    }
  `,
  styles: [`
    .page { width: 100%; box-sizing: border-box; padding: 32px 40px; }
    .page-header { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 16px; margin-bottom: 28px; }
    .page-header h1 { font-family: var(--font-heading); font-size: 28px; font-weight: 700; margin: 0; }
    .page-sub { color: var(--color-text-muted); font-size: 14px; margin: 4px 0 0; }
    .header-actions { display: flex; flex-wrap: wrap; gap: 10px; }

    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 20px; }
    .skeleton-card { height: 200px; border-radius: var(--radius-lg); background: linear-gradient(90deg, var(--color-bg-app) 25%, var(--color-border) 50%, var(--color-bg-app) 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

    .agent-card { min-width: 0; padding: 24px; display: flex; flex-direction: column; gap: 10px; }
    .agent-card-top { display: flex; align-items: center; justify-content: space-between; }
    .agent-avatar { width: 44px; height: 44px; border-radius: 14px; background: var(--color-brand-light); color: var(--color-brand); display: flex; align-items: center; justify-content: center; }
    .agent-card h3 { margin: 4px 0 0; font-size: 17px; font-weight: 700; overflow-wrap: anywhere; }
    .agent-desc { color: var(--color-text-muted); font-size: 13px; margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 36px; overflow-wrap: anywhere; }
    .agent-meta { display: flex; gap: 8px; flex-wrap: wrap; }
    .meta-pill { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--color-text-muted); background: var(--color-bg-app); padding: 3px 10px; border-radius: var(--radius-pill); }
    /* Dos columnas iguales: caben en la tarjeta más estrecha y quedan alineadas abajo entre tarjetas. */
    .agent-card-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: auto; padding-top: 6px; }
    .agent-card-actions .btn { padding-inline: 8px; white-space: nowrap; }
    .agent-card-actions .btn-remove { color: var(--color-error-text); }

    .badge-success { background: #DCFCE7; color: #16A34A; }
    .badge-muted { background: var(--color-bg-app); color: var(--color-text-muted); }

    .empty-state { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 64px 24px; text-align: center; color: var(--color-text-muted); }

    /* Overlay + panel (playground) */
    .overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(3px); display: flex; align-items: stretch; justify-content: flex-end; z-index: 100; }
    .drawer { width: 600px; max-width: 100%; background: #fff; box-shadow: -10px 0 40px rgba(0,0,0,.15); display: flex; flex-direction: column; height: 100vh; height: 100dvh; padding-top: var(--safe-top, 0px); padding-bottom: var(--safe-bottom, 0px); box-sizing: border-box; animation: slideInRight .25s var(--transition-spring); }
    @keyframes slideInRight { from { transform: translateX(40px); opacity: .6; } to { transform: translateX(0); opacity: 1; } }
    .drawer-header { padding: 28px 32px 18px; display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--color-border); flex-shrink: 0; }
    .drawer-title-group h2 { margin: 0 0 4px; font-size: 22px; font-weight: 800; letter-spacing: -.5px; display: flex; align-items: center; gap: 8px; }
    .subtitle { color: var(--color-text-muted); font-size: 13px; margin: 0; }
    .header-right { display: flex; align-items: center; gap: 10px; }
    .publish-toggle { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .publish-toggle span { display: inline-flex; align-items: center; gap: 5px; }

    .tabs { display: flex; gap: 4px; margin-bottom: 24px; border-bottom: 1px solid var(--color-border); flex-shrink: 0; overflow-x: auto; }
    .editor-body { display: flex; flex-direction: column; }
    .tab { display: inline-flex; align-items: center; gap: 6px; padding: 10px 9px; border: none; background: none; color: var(--color-text-muted); font-size: 13px; font-weight: 600; cursor: pointer; border-bottom: 2px solid transparent; white-space: nowrap; }
    .tab.active { color: var(--color-brand); border-bottom-color: var(--color-brand); }


    .field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 18px; }
    .field-row { display: flex; gap: 16px; }
    .field-row .field { flex: 1; }
    .field-label { font-size: 13px; font-weight: 600; color: var(--color-text-main); }
    .field-hint { font-size: 12px; color: var(--color-text-muted); }
    .ad-links-title { margin: 28px 0 12px; font-family: var(--font-heading); font-size: 16px; color: var(--color-text-main); }
    .ad-links-toggle { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; font-size: 14px; font-weight: 600; cursor: pointer; }
    .ad-links-toggle + .field-hint { margin: 0 0 16px; }
    .textarea { resize: vertical; min-height: 90px; }

    .prompt-history { margin: 16px 0 0; color: var(--color-text-subtle); }
    .prompt-history a { color: var(--color-brand-text); font-weight: 600; }

    /* Handoff tab */
    .target-add { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .target-add .select { flex: 0 0 130px; }
    .target-add .input { flex: 1 1 200px; }
    .target-add .input + .select { flex: 1 1 200px; }
    .chip-sub { font-weight: 500; opacity: .75; }
    .number-list { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .number-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 8px 6px 12px; background: var(--color-brand-light); color: var(--color-brand); border: 1px solid var(--color-brand); border-radius: var(--radius-pill); font-size: 12px; font-weight: 600; }
    .chip-x { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer; transition: background var(--transition-fast); }
    .chip-x:hover { background: rgba(0,0,0,.08); }

    /* Files tab */
    .file-upload-form { border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 16px; background: var(--color-bg-app); margin-bottom: 4px; }
    .alias-code { font-family: monospace; font-size: 11px; background: var(--color-brand-light); color: var(--color-brand); padding: 2px 6px; border-radius: 4px; }

    .inline-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 32px; text-align: center; color: var(--color-text-muted); font-size: 13px; }

    .channel-group-title { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--color-text-muted); margin: 0 0 12px; }
    .account-row { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border: 1.5px solid var(--color-border); border-radius: var(--radius-lg); margin-bottom: 10px; cursor: pointer; transition: all var(--transition-fast); }
    .account-row.selected { border-color: var(--color-brand); background: var(--color-brand-light); }
    .account-info { display: flex; flex-direction: column; flex: 1; }
    .account-label { font-weight: 600; font-size: 14px; }
    .account-sub { font-size: 12px; color: var(--color-text-muted); }

    .switch { position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position: absolute; inset: 0; background: var(--color-border); border-radius: 24px; transition: .2s; cursor: pointer; }
    .slider::before { content: ''; position: absolute; height: 18px; width: 18px; left: 3px; top: 3px; background: #fff; border-radius: 50%; transition: .2s; }
    .switch input:checked + .slider { background: var(--color-brand); }
    .switch input:checked + .slider::before { transform: translateX(20px); }

    .upload-zone { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 24px; border: 2px dashed var(--color-border); border-radius: var(--radius-lg); background: #fff; cursor: pointer; transition: border-color var(--transition-fast); margin-bottom: 16px; }
    .upload-zone:hover { border-color: var(--color-brand); }
    .upload-zone.uploading { opacity: .6; pointer-events: none; }
    .upload-label { font-size: 14px; font-weight: 600; }
    .upload-hint { font-size: 11px; color: var(--color-text-muted); }

    .doc-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
    .doc-row { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: #fff; }
    .doc-info { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .doc-name { font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .doc-meta { font-size: 12px; color: var(--color-text-muted); }
    .doc-meta .proc { color: var(--color-brand); }
    .doc-meta .err { color: var(--color-error-text); }

    .editor-grid { display: grid; gap: 32px; align-items: start; }
    .editor-main { min-width: 0; }
    .live { display: flex; flex-direction: column; height: 520px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); overflow: hidden; background: var(--color-white); }
    .live h2 { display: flex; align-items: center; gap: 8px; margin: 0; padding: 16px 20px; font-size: 15px; font-weight: 700; border-bottom: 1px solid var(--color-border); }
    .live-empty { margin: auto; padding: 24px; max-width: 260px; text-align: center; font-size: 14px; color: var(--color-text-muted); }
    @media (min-width: 1200px) {
      .editor-grid { grid-template-columns: minmax(0, 1fr) 400px; }
      .live { position: sticky; top: 0; height: calc(100dvh - 190px); min-height: 420px; }
    }

    @media (max-width: 768px) {
      .page { padding: 20px 16px; }
      .grid { grid-template-columns: minmax(0, 1fr); }
      .drawer-header { padding: 20px 18px 14px; flex-wrap: wrap; }
      .header-right { flex-wrap: wrap; }
      .tabs { margin-bottom: 18px; }
      .field-row { flex-direction: column; gap: 0; }
    }

    @media (max-width: 480px) {
      .page-header h1 { font-size: 22px; }
      .agent-card { padding: 18px; }
      .drawer-title-group h2 { font-size: 19px; }
    }
  `],
})
export class AiAgentsComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirmSvc = inject(ConfirmService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly exampleToken = '{{SEND_FILE:alias}}';
  readonly handoffToken = '{{HANDOFF:motivo}}';
  fileToken(alias: string) { return '{{SEND_FILE:' + alias + '}}'; }

  readonly Bot = Bot; readonly Plus = Plus; readonly X = X; readonly Trash2 = Trash2;
  readonly Send = Send; readonly Upload = Upload; readonly FileText = FileText;
  readonly MessageSquare = MessageSquare; readonly Smartphone = Smartphone; readonly Check = Check;
  readonly Sparkles = Sparkles; readonly Wand2 = Wand2; readonly MessageSquareOff = MessageSquareOff; readonly BookOpen = BookOpen; readonly Phone = Phone;
  readonly RefreshCw = RefreshCw; readonly Power = Power; readonly Pencil = Pencil;
  readonly FlaskConical = FlaskConical; readonly Paperclip = Paperclip; readonly Copy = Copy;
  readonly Instagram = Instagram; readonly Facebook = Facebook; readonly Mail = Mail; readonly Settings = Settings;
  readonly PhoneForwarded = PhoneForwarded; readonly ShoppingCart = ShoppingCart;
  readonly CalendarDays = CalendarDays;

  readonly sections: { key: Section; label: string; icon: typeof Bot }[] = [
    { key: 'general', label: 'General', icon: Bot },
    { key: 'prompt', label: 'Instrucciones', icon: FileText },
    { key: 'channels', label: 'Canales', icon: Smartphone },
    { key: 'knowledge', label: 'Conocimiento', icon: BookOpen },
    { key: 'files', label: 'Archivos', icon: Paperclip },
    { key: 'store', label: 'Tienda', icon: ShoppingCart },
    { key: 'calendar', label: 'Agenda', icon: CalendarDays },
    { key: 'handoff', label: 'Derivación', icon: PhoneForwarded },
    { key: 'advanced', label: 'Avanzado', icon: Sparkles },
  ];

  agents = signal<Agent[]>([]);
  accounts = signal<WaAccount[]>([]);
  igAccounts = signal<IgAccount[]>([]);
  msAccounts = signal<MsAccount[]>([]);
  emailAccounts = signal<EmailAcc[]>([]);
  loading = signal(true);

  // editor
  drawerOpen = signal(false);
  section = signal<Section>('general');
  form: Agent = blankAgent();
  saving = signal(false);
  docs = signal<KDoc[]>([]);
  uploading = signal(false);

  // derivación a un agente humano
  newTarget: { channel: HandoffChannel; to: string; accountId: string } = { channel: 'whatsapp', to: '', accountId: '' };

  // agent files
  agentFiles = signal<AgentFile[]>([]);
  /** Ya se sabe qué archivos tiene el agente abierto. */
  filesReady = signal(false);
  uploadingFile = signal(false);
  newFileAlias = '';
  newFileName = '';

  // modelos disponibles del proveedor elegido (Avanzado)
  models = signal<ModelOption[]>([]);
  modelsSource = signal<'live' | 'catalog'>('catalog');
  modelsLoading = signal(false);
  customModel = signal(false);

  // playground
  playgroundAgent = signal<Agent | null>(null);

  @HostListener('document:keydown.escape')
  onEsc() {
    // El editor a pantalla completa maneja su propio ESC (y pregunta si hay cambios).
    if (this.playgroundAgent()) this.closePlayground();
  }

  ngOnInit() {
    this.load();
    this.loadAccounts();
    this.loadIgAccounts();
    this.loadMsAccounts();
    this.loadEmailAccounts();
  }

  load() {
    this.loading.set(true);
    this.http.get<Agent[]>(`${API}/ai-agents`).subscribe({
      next: a => {
        this.agents.set(a);
        this.loading.set(false);
        this.openFromQuery();
      },
      error: () => this.loading.set(false),
    });
  }

  /** `?edit=<id>`: abre ese agente (p. ej. recién creado con el generador). */
  private openFromQuery() {
    const id = this.route.snapshot.queryParamMap.get('edit');
    const agent = id ? this.agents().find(a => a._id === id) : undefined;
    if (!agent) return;
    // Primero se limpia la URL y luego se abre: el editor añade su propio ?form=.
    void this.router
      .navigate([], { queryParams: { edit: null }, queryParamsHandling: 'merge', replaceUrl: true })
      .then(() => this.openEdit(agent));
  }

  /** Al cambiar de proveedor el modelo elegido deja de ser válido. */
  onProviderChange(provider: string) {
    this.form.aiModel = '';
    this.customModel.set(false);
    this.loadModels(provider);
  }

  onModelChange(value: string) {
    if (value === '__custom') {
      this.customModel.set(true);
      this.form.aiModel = '';
    } else {
      this.customModel.set(false);
    }
  }

  /** Nota del modelo elegido (para qué sirve / cuánto cuesta). */
  selectedModelNote(): string | null {
    return this.models().find(m => m.id === this.form.aiModel)?.note ?? null;
  }

  /** Pregunta al backend qué modelos admite hoy la API key del tenant. */
  loadModels(provider: string) {
    if (!provider || provider === 'auto') { this.models.set([]); return; }
    this.modelsLoading.set(true);
    this.http
      .get<{ source: 'live' | 'catalog'; models: ModelOption[] }>(
        `${API}/ai-agents/models`, { params: { provider } },
      )
      .subscribe({
        next: r => {
          this.models.set(r.models);
          this.modelsSource.set(r.source);
          this.modelsLoading.set(false);
          // un modelo guardado que el proveedor ya no sirve se edita a mano
          const current = this.form.aiModel;
          this.customModel.set(!!current && !r.models.some(m => m.id === current));
        },
        error: () => { this.models.set([]); this.modelsLoading.set(false); },
      });
  }

  /** Cuentas conectadas en Configuración — acá solo se seleccionan (lectura). */
  loadAccounts() {
    this.http.get<WaAccount[]>(`${API}/whatsapp-accounts`).subscribe({
      next: a => this.accounts.set(a),
      error: () => {},
    });
  }

  loadIgAccounts() {
    this.http.get<IgAccount[]>(`${API}/instagram-accounts`).subscribe({
      next: a => this.igAccounts.set(a),
      error: () => {},
    });
  }

  loadEmailAccounts() {
    this.http.get<EmailAcc[]>(`${API}/email-accounts`).subscribe({
      next: a => this.emailAccounts.set(a),
      error: () => {},
    });
  }

  loadMsAccounts() {
    this.http.get<MsAccount[]>(`${API}/messenger-accounts`).subscribe({
      next: a => this.msAccounts.set(a),
      error: () => {},
    });
  }

  // ---- Editor ----
  openNew() {
    this.form = blankAgent();
    this.docs.set([]);
    this.agentFiles.set([]);
    this.filesReady.set(false);
    this.newFileAlias = '';
    this.newFileName = '';
    this.section.set('general');
    this.models.set([]);
    this.customModel.set(false);
    this.formSnapshot = snapshotOf(this.form);
    this.drawerOpen.set(true);
  }

  openEdit(a: Agent) {
    const base = blankAgent();
    this.form = {
      ...base, ...a,
      accountIds: [...(a.accountIds || [])],
      instagramAccountIds: [...(a.instagramAccountIds || [])],
      messengerAccountIds: [...(a.messengerAccountIds || [])],
      emailAccountIds: [...(a.emailAccountIds || [])],
      // Los agentes creados antes de la derivación no traen estos campos.
      // Los números de la lista antigua pasan a ser destinatarios de WhatsApp
      // con la cuenta que tenía el agente; al guardar ya no se usa esa lista.
      handoffTargets: this.mergeLegacyTargets(a),
      handoffNumbers: [],
      handoffAccountId: '',
      handoffMessage: a.handoffMessage || base.handoffMessage,
      handoffTemplateLang: a.handoffTemplateLang || 'es',
      storeUrl: a.storeUrl || '',
      storeCartMode: a.storeCartMode || 'native',
      adLinks: adLinksForm(a.adLinks as unknown as AdLinksDto | undefined),
      calendar: normalizeAgentCalendar(a.calendar),
    };
    this.newTarget = { channel: 'whatsapp', to: '', accountId: '' };
    this.section.set('general');
    this.docs.set([]);
    this.agentFiles.set([]);
    this.filesReady.set(false);
    this.newFileAlias = '';
    this.newFileName = '';
    this.formSnapshot = snapshotOf(this.form);
    this.drawerOpen.set(true);
    this.loadModels(this.form.provider);
    this.loadDocs(a._id);
    this.loadFiles(a._id);
  }

  onTabKey(e: KeyboardEvent) {
    const list = this.sections.map(t => t.key);
    const at = list.indexOf(this.section());
    const next = { ArrowRight: (at + 1) % list.length, ArrowLeft: (at - 1 + list.length) % list.length, Home: 0, End: list.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    this.section.set(list[next]);
    document.getElementById(`agent-tab-${list[next]}`)?.focus();
  }

  closeDrawer() { this.drawerOpen.set(false); }

  /** Salir a las versiones cierra el editor: antes se avisa de lo no guardado. */
  async openVersions(e: MouseEvent) {
    // Con Ctrl o Cmd se abre en otra pestaña y aquí no se pierde nada.
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const id = this.form._id;
    const ok = !this.isDirty() || await this.confirmSvc.confirm({
      title: 'Tienes cambios sin guardar',
      message: 'Si sales ahora se pierden los cambios de este agente.',
      confirmText: 'Salir sin guardar',
      cancelText: 'Seguir editando',
      danger: true,
    });
    if (ok) void this.router.navigate(['/ai-agents', id, 'mejoras']);
  }

  /** Foto del formulario al abrirlo, para avisar de cambios sin guardar. */
  private formSnapshot = '';
  isDirty() { return snapshotOf(this.form) !== this.formSnapshot; }

  private mergeLegacyTargets(a: Agent): HandoffTarget[] {
    const targets = (a.handoffTargets || []).map(t => ({ ...t }));
    for (const n of a.handoffNumbers || []) {
      if (!targets.some(t => t.channel === 'whatsapp' && t.to === n)) {
        targets.push({ channel: 'whatsapp', to: n, ...(a.handoffAccountId ? { accountId: a.handoffAccountId } : {}) });
      }
    }
    return targets;
  }

  addHandoffTarget() {
    const { channel, accountId } = this.newTarget;
    const isEmail = channel === 'email';
    const to = isEmail ? this.newTarget.to.trim().toLowerCase() : this.newTarget.to.replace(/\D/g, '');
    if (isEmail ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) : to.length < 8) {
      this.toast.error(isEmail ? 'Escribe un correo válido' : 'Escribe el número con código de país (ej: 51999888777)');
      return;
    }
    if (this.form.handoffTargets.some(t => t.channel === channel && t.to === to)) {
      this.toast.error('Ese destinatario ya está en la lista');
      return;
    }
    const target: HandoffTarget = { channel, to, ...(accountId && channel !== 'sms' ? { accountId } : {}) };
    this.form = { ...this.form, handoffTargets: [...this.form.handoffTargets, target] };
    this.newTarget = { channel, to: '', accountId };
  }

  removeHandoffTarget(target: HandoffTarget) {
    this.form = { ...this.form, handoffTargets: this.form.handoffTargets.filter(t => t !== target) };
  }

  targetIcon(t: HandoffTarget) {
    return t.channel === 'email' ? Mail : t.channel === 'sms' ? MessageSquare : Phone;
  }

  targetText(t: HandoffTarget): string {
    if (t.channel === 'email') return t.to;
    return `${t.channel === 'sms' ? 'SMS' : 'WhatsApp'} +${t.to}`;
  }

  /** Nombre de la cuenta elegida para el aviso; vacío si es la automática. */
  targetAccount(t: HandoffTarget): string {
    if (!t.accountId) return '';
    return t.channel === 'email'
      ? this.emailAccounts().find(a => a._id === t.accountId)?.email ?? ''
      : this.accounts().find(a => a._id === t.accountId)?.label ?? '';
  }

  toggleAccount(id: string) {
    const ids = this.form.accountIds.includes(id)
      ? this.form.accountIds.filter(x => x !== id)
      : [...this.form.accountIds, id];
    this.form = { ...this.form, accountIds: ids };
  }

  toggleIgAccount(id: string) {
    const ids = this.form.instagramAccountIds.includes(id)
      ? this.form.instagramAccountIds.filter(x => x !== id)
      : [...this.form.instagramAccountIds, id];
    this.form = { ...this.form, instagramAccountIds: ids };
  }

  /** Los agentes creados antes del correo no traen el campo. */
  emailCount(a: Agent): number { return (a.emailAccountIds as string[] | undefined)?.length ?? 0; }

  toggleEmailAccount(id: string) {
    const ids = this.form.emailAccountIds.includes(id)
      ? this.form.emailAccountIds.filter(x => x !== id)
      : [...this.form.emailAccountIds, id];
    this.form = { ...this.form, emailAccountIds: ids };
  }

  toggleMsAccount(id: string) {
    const ids = this.form.messengerAccountIds.includes(id)
      ? this.form.messengerAccountIds.filter(x => x !== id)
      : [...this.form.messengerAccountIds, id];
    this.form = { ...this.form, messengerAccountIds: ids };
  }

  save() {
    if (!this.form.name.trim() || !this.form.systemPrompt.trim()) {
      const noName = !this.form.name.trim();
      this.section.set(noName ? 'general' : 'prompt');
      this.toast.error(noName ? 'Ponle un nombre al agente' : 'Escribe las instrucciones del agente');
      return;
    }
    if (this.form.handoffEnabled && this.form.handoffTargets.length === 0) {
      this.section.set('handoff');
      this.toast.error('Agrega al menos un destinatario que reciba el aviso de derivación');
      return;
    }
    const cal = this.form.calendar;
    if (cal.enabled && (!cal.hours.length || cal.hours.some((h) => h.start >= h.end))) {
      this.section.set('calendar');
      this.toast.error('Revisa el horario de atención: cada día activo necesita una hora de inicio menor que la de fin');
      return;
    }
    this.saving.set(true);
    const { _id, ...rest } = this.form;
    const { enabled, campaign, domains } = rest.adLinks;
    const adLinks: AdLinksDto = { enabled, campaign: campaign.trim(), domains: domains.split(/[\s,;]+/).filter(Boolean) };
    const body = { ...rest, adLinks, calendar: agentCalendarPayload(cal) };
    const req = _id
      ? this.http.patch<Agent>(`${API}/ai-agents/${_id}`, body)
      : this.http.post<Agent>(`${API}/ai-agents`, body);
    req.subscribe({
      next: (a) => {
        this.toast.success(this.form._id ? 'Agente actualizado' : 'Agente creado');
        this.saving.set(false);
        if (!this.form._id) {
          this.form = { ...this.form, _id: a._id };
          this.loadFiles(a._id);
        }
        // El editor sigue abierto: lo guardado pasa a ser la referencia para
        // `dirty`, o volver avisaría de cambios sin guardar que ya se guardaron.
        this.formSnapshot = snapshotOf(this.form);
        this.load();
      },
      error: (err) => { this.toast.error(err?.error?.message || 'Error al guardar'); this.saving.set(false); },
    });
  }

  /** Snippet para la tienda: atiende /?fc_pedido=ID:CANT,… y abre el checkout. */
  async copyCartSnippet() {
    try {
      await navigator.clipboard.writeText(CART_SNIPPET);
      this.toast.success('Snippet copiado: pégalo en WordPress con el plugin Code Snippets');
    } catch {
      this.toast.error('No se pudo copiar el snippet');
    }
  }

  async remove(a: Agent) {
    const ok = await this.confirmSvc.confirm({
      title: 'Eliminar agente', message: `¿Eliminar "${a.name}" y su base de conocimiento?`,
      confirmText: 'Eliminar', danger: true,
    });
    if (!ok) return;
    this.http.delete(`${API}/ai-agents/${a._id}`).subscribe({
      next: () => { this.toast.success('Agente eliminado'); this.load(); },
      error: (err) => this.toast.error(err?.error?.message || 'Error al eliminar'),
    });
  }

  // ---- Knowledge ----
  loadDocs(agentId: string) {
    if (!agentId) return;
    this.http.get<KDoc[]>(`${API}/ai-agents/${agentId}/docs`).subscribe({
      next: d => this.docs.set(d),
      error: () => {},
    });
  }

  onFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.form._id) return;
    this.uploading.set(true);
    const fd = new FormData();
    fd.append('file', file);
    this.http.post<{ url: string; key: string; contentType: string }>(`${API}/upload?folder=agent-docs`, fd).subscribe({
      next: (up) => {
        this.http.post<KDoc>(`${API}/ai-agents/${this.form._id}/docs`, {
          filename: file.name, url: up.url, key: up.key, contentType: up.contentType,
        }).subscribe({
          next: () => {
            this.toast.success('Documento en proceso de indexación');
            this.uploading.set(false);
            this.loadDocs(this.form._id);
            setTimeout(() => this.loadDocs(this.form._id), 3500);
          },
          error: (err) => { this.toast.error(err?.error?.message || 'Error al indexar'); this.uploading.set(false); },
        });
      },
      error: (err) => { this.toast.error(err?.error?.message || 'Error al subir archivo'); this.uploading.set(false); },
    });
  }

  async deleteDoc(d: KDoc) {
    const ok = await this.confirmSvc.confirm({
      title: 'Eliminar documento', message: `¿Eliminar "${d.filename}" de la base de conocimiento?`,
      confirmText: 'Eliminar', danger: true,
    });
    if (!ok) return;
    this.http.delete(`${API}/ai-agents/${this.form._id}/docs/${d._id}`).subscribe({
      next: () => { this.toast.success('Documento eliminado'); this.loadDocs(this.form._id); },
      error: (err) => this.toast.error(err?.error?.message || 'Error al eliminar'),
    });
  }

  // ---- Agent Files ----
  loadFiles(agentId: string) {
    if (!agentId) return;
    this.http.get<AgentFile[]>(`${API}/ai-agents/${agentId}/files`).subscribe({
      next: f => { this.agentFiles.set(f); this.filesReady.set(true); },
      error: () => {},
    });
  }

  sanitizeAlias() {
    this.newFileAlias = this.newFileAlias.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_-]/g, '');
  }

  onAgentFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.form._id) return;
    if (!this.newFileAlias.trim()) {
      this.toast.error('Escribe un alias antes de seleccionar el archivo');
      (event.target as HTMLInputElement).value = '';
      return;
    }
    if (!this.newFileName.trim()) {
      this.toast.error('Escribe un nombre descriptivo antes de seleccionar el archivo');
      (event.target as HTMLInputElement).value = '';
      return;
    }
    this.uploadingFile.set(true);
    const fd = new FormData();
    fd.append('file', file);
    this.http.post<{ url: string; key: string; contentType: string }>(`${API}/upload?folder=agent-files`, fd).subscribe({
      next: (up) => {
        this.http.post<AgentFile>(`${API}/ai-agents/${this.form._id}/files`, {
          alias: this.newFileAlias.trim(),
          name: this.newFileName.trim(),
          filename: file.name,
          url: up.url,
          key: up.key,
          contentType: up.contentType,
        }).subscribe({
          next: () => {
            this.toast.success('Archivo registrado');
            this.uploadingFile.set(false);
            this.newFileAlias = '';
            this.newFileName = '';
            (event.target as HTMLInputElement).value = '';
            this.loadFiles(this.form._id);
          },
          error: (err) => {
            this.toast.error(err?.error?.message || 'Error al registrar archivo');
            this.uploadingFile.set(false);
          },
        });
      },
      error: (err) => { this.toast.error(err?.error?.message || 'Error al subir archivo'); this.uploadingFile.set(false); },
    });
  }

  async deleteAgentFile(f: AgentFile) {
    const ok = await this.confirmSvc.confirm({
      title: 'Eliminar archivo', message: `¿Eliminar "${f.name}"? El token {{SEND_FILE:${f.alias}}} dejará de funcionar.`,
      confirmText: 'Eliminar', danger: true,
    });
    if (!ok) return;
    this.http.delete(`${API}/ai-agents/${this.form._id}/files/${f._id}`).subscribe({
      next: () => { this.toast.success('Archivo eliminado'); this.loadFiles(this.form._id); },
      error: (err) => this.toast.error(err?.error?.message || 'Error al eliminar'),
    });
  }

  copyToken(alias: string) {
    const token = `{{SEND_FILE:${alias}}}`;
    navigator.clipboard.writeText(token).then(() => this.toast.success('Token copiado'));
  }

  // ---- Playground ----
  openPlayground(a: Agent) {
    this.playgroundAgent.set(a);
  }
  closePlayground() { this.playgroundAgent.set(null); }
  kchars(n: number): number { return Math.round(n / 1000); }
}
