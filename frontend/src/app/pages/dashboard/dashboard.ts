import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { PermissionsService } from '../../auth/permissions.service';
import {
  LucideAngularModule, ContactRound, Target, Bot, RefreshCw, TrendingUp, TrendingDown, Minus, MessageCircle, Megaphone, HeartPulse,
  FileText, CalendarCheck, CalendarClock, Telescope, ShieldBan, Timer, Wallet, ArrowUpRight, Hand, ListTodo, Phone, PhoneMissed, Rocket,
} from 'lucide-angular';
import { NgTemplateOutlet } from '@angular/common';
import { environment } from '../../../environments/environment';
import { MessageCostsCardComponent } from './message-costs-card';
import { UserPerformanceCardComponent } from './user-performance-card';
import { PinnedReportsCardComponent } from '../reports/pinned-reports-card';
import { EmptyStateComponent } from '../../shared/ui';
import {
  BarListComponent, ChartCardComponent, CountUpComponent, FunnelComponent, HeatmapComponent,
  SparklineComponent, TimeChartComponent, bucketLabel, formatMinutes, formatValue,
  type VizFormat, type VizItem, type VizSeries, type VizTable,
} from '../../shared/charts';
import type {
  AnalyticsChannel, AnalyticsRange, Breakdown, DashboardAnalytics,
} from '../../shared/models/analytics.model';

const API = environment.apiUrl;
const PREFS_KEY = 'dashboard.filters';

interface Tile { key: keyof DashboardAnalytics['kpis']; label: string; icon: typeof Bot; format: VizFormat; color: string; link?: string; module?: string }

const TILES: Tile[] = [
  { key: 'wonValue', label: 'Ventas ganadas', icon: Wallet, format: 'money', color: 'var(--chart-1)', link: '/leads', module: 'leads' },
  { key: 'newLeads', label: 'Oportunidades nuevas', icon: Target, format: 'int', color: 'var(--chart-1)', link: '/leads', module: 'leads' },
  { key: 'newContacts', label: 'Contactos nuevos', icon: ContactRound, format: 'int', color: 'var(--chart-1)', link: '/customers', module: 'customers' },
  { key: 'inbound', label: 'Mensajes recibidos', icon: MessageCircle, format: 'int', color: 'var(--chart-1)', link: '/inbox', module: 'inbox' },
];

type Tab = 'chats' | 'sales' | 'growth' | 'calls' | 'team' | 'costs' | 'reports';
const TAB_KEY = 'dashboard.tab';

/** Llamadas de WhatsApp (HU6): solo para quien tiene el módulo. */
const CALL_TILES: Tile[] = [
  { key: 'calls', label: 'Llamadas', icon: Phone, format: 'int', color: 'var(--chart-1)', link: '/llamadas', module: 'calls' },
  { key: 'callsMissed', label: 'Llamadas perdidas', icon: PhoneMissed, format: 'int', color: 'var(--chart-2)', link: '/llamadas', module: 'calls' },
  { key: 'callAvgDuration', label: 'Duración media', icon: Timer, format: 'min', color: 'var(--chart-1)', link: '/llamadas', module: 'calls' },
];

type Kpi = NonNullable<DashboardAnalytics['kpis'][keyof DashboardAnalytics['kpis']]>;

/** La duración llega en segundos y el formato 'min' espera minutos. */
export function callKpi(key: Tile['key'], k: Kpi | undefined): Kpi {
  const empty: Kpi = { value: 0, previous: 0, delta: null, series: [] };
  if (!k) return empty;
  if (key !== 'callAvgDuration') return k;
  const m = (v: number) => v / 60;
  return { ...k, value: m(k.value), previous: m(k.previous), series: k.series.map(m) };
}

function readTab(): Tab {
  try { return (localStorage.getItem(TAB_KEY) as Tab | null) ?? 'chats'; } catch { return 'chats'; }
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [MessageCostsCardComponent, UserPerformanceCardComponent, PinnedReportsCardComponent, EmptyStateComponent,
    RouterLink, NgTemplateOutlet, LucideAngularModule, BarListComponent, ChartCardComponent, CountUpComponent,
    FunnelComponent, HeatmapComponent, SparklineComponent, TimeChartComponent,
  ],
  template: `
    <div class="page animate-fade-in">
      <header class="head">
        <div>
          <h1 class="page-title">{{ saludo() }}, {{ firstName() }}</h1>
          <p class="page-subtitle">Así va tu negocio {{ periodText() }}{{ channelText() }}.</p>
        </div>
        <div class="filters">
          <div class="seg" role="radiogroup" aria-label="Periodo">
            @for (r of ranges; track r.key) {
              <button type="button" role="radio" [attr.aria-checked]="range() === r.key"
                      [class.on]="range() === r.key" (click)="setRange(r.key)">{{ r.label }}</button>
            }
          </div>
          <select class="select channel" aria-label="Canal" [value]="channel()" (change)="setChannel($any($event.target).value)">
            @for (c of channels; track c.key) { <option [value]="c.key">{{ c.label }}</option> }
          </select>
          <button type="button" class="btn btn-secondary btn-icon refresh" [class.spin]="loading()"
                  (click)="load()" title="Actualizar" aria-label="Actualizar">
            <lucide-icon [img]="RefreshCw" [size]="16" [strokeWidth]="2.4" />
          </button>
        </div>
      </header>

      @if (!data() && loading()) {
        <div class="skeleton" role="status" aria-label="Cargando">
          @for (i of [1, 2, 3, 4]; track i) { <div class="sk"></div> }
          <div class="sk sk-wide"></div><div class="sk sk-tall"></div>
        </div>
      } @else if (!data() && error()) {
        <div class="empty-state card">
          <p>{{ error() }}</p>
          <button class="btn btn-secondary btn-sm" (click)="load()">Reintentar</button>
        </div>
      } @else if (data(); as d) {
        <div class="content" [class.stale]="loading()">

          <section class="attention card" aria-labelledby="attention-title">
            <h2 id="attention-title">Qué atender ahora</h2>
            @if (attention().length) {
              <ul>
                @for (a of attention(); track a.key) {
                  <li>
                    <a [routerLink]="a.route" [queryParams]="a.params">
                      <span class="att-icon"><lucide-icon [img]="a.icon" [size]="18" [strokeWidth]="2.2" aria-hidden="true" /></span>
                      <strong>{{ a.count }}&ngsp;</strong>
                      <span class="att-text">{{ a.text }}</span>
                      <lucide-icon class="att-go" [img]="ArrowUpRight" [size]="16" aria-hidden="true" />
                    </a>
                  </li>
                }
              </ul>
            } @else {
              <p class="muted">Todo al día: nadie espera respuesta y no hay tareas vencidas.</p>
            }
          </section>

          @if (starting()) {
            <app-empty-state [icon]="Rocket" title="Aún no hay actividad que mostrar"
              text="Aquí verás tus ventas y mensajes. Para empezar, conecta un canal y trae a tus clientes.">
              @if (can('settings')) { <a class="btn btn-primary" routerLink="/settings/whatsapp">Conectar WhatsApp</a> }
              @if (can('customers')) { <a class="btn btn-secondary" routerLink="/customers">Importar clientes</a> }
              @if (can('ai-agents')) { <a class="btn btn-secondary" routerLink="/ai-agents">Crear un agente IA</a> }
            </app-empty-state>
          } @else {
          <section class="tiles" aria-label="Cifras del periodo">
            @for (t of tiles; track t.key; let i = $index) {
              <ng-container *ngTemplateOutlet="tileTpl; context: { t: t, k: d.kpis[t.key], i: i }" />
            }
          </section>

          <div class="tabs" role="tablist" aria-label="Detalle" (keydown)="onTabKey($event)">
            @for (t of tabs(); track t.key) {
              <button type="button" role="tab" [id]="'dash-tab-' + t.key" aria-controls="dash-panel" [attr.aria-selected]="tab() === t.key"
                [tabindex]="tab() === t.key ? 0 : -1" [class.on]="tab() === t.key" (click)="setTab(t.key)">{{ t.label }}</button>
            }
          </div>

          <ng-template #tileTpl let-t="t" let-k="k" let-i="i">
            <a class="tile" [style.--i]="i" [routerLink]="t.link && can(t.module!) ? t.link : null">
              <div class="tile-head">
                <span class="tile-icon" [style.color]="t.color"><lucide-icon [img]="t.icon" [size]="18" [strokeWidth]="2.4" /></span>
                <span class="tile-label">{{ t.label }}</span>
              </div>
              <div class="tile-value"><app-count-up [value]="k.value" [format]="t.format" /></div>
              <div class="tile-foot">
                <span class="pill" [class.up]="(k.delta ?? 0) > 0" [class.down]="(k.delta ?? 0) < 0">
                  <lucide-icon [img]="trendIcon(k.delta)" [size]="13" [strokeWidth]="2.6" />{{ deltaText(k.delta) }}
                </span>
                <span class="muted">vs. {{ fmt(k.previous, t.format) }}</span>
              </div>
              <app-sparkline [data]="k.series" [color]="t.color" />
            </a>
          </ng-template>

          <div id="dash-panel" role="tabpanel" [attr.aria-labelledby]="'dash-tab-' + tab()" tabindex="0">
          @switch (tab()) {
          @case ('chats') {
          @if (d.kpis.inbound.value) {
          <div class="grid g-21">
            <app-chart-card heading="Actividad de mensajes" [subtitle]="'Recibidos y respondidos por ' + bucketWord()"
                            [table]="activityTable()">
              <app-time-chart [labels]="d.range.buckets" [series]="activitySeries()" ariaLabel="Actividad de mensajes" [height]="240" />
            </app-chart-card>
            <app-chart-card heading="Velocidad de respuesta" subtitle="Del primer mensaje del cliente a la respuesta">
              <dl class="stats">
                <div><dt>En 5 min o menos</dt><dd>{{ d.response.withinFiveMinutes ?? 0 }}%</dd></div>
                <div><dt>Mediana</dt><dd>{{ minutes(d.response.medianMinutes) }}</dd></div>
                <div><dt>9 de cada 10 en</dt><dd>{{ minutes(d.response.p90Minutes) }}</dd></div>
                <div><dt>IA</dt><dd>{{ minutes(d.response.aiMedianMinutes) }}</dd></div>
                <div><dt>Personas</dt><dd>{{ minutes(d.response.humanMedianMinutes) }}</dd></div>
                <div><dt>Respondido por la IA</dt><dd>{{ d.kpis.aiShare.value }}%</dd></div>
                <div><dt>Sin responder</dt><dd [class.warn]="d.response.unanswered > 0">{{ d.response.unanswered }}</dd></div>
              </dl>
            </app-chart-card>
          </div>

          <div class="grid g-21">
            <app-chart-card heading="¿Cuándo te escriben?" subtitle="Mensajes recibidos por día y hora" [table]="heatTable()">
              <app-heatmap [data]="d.heatmap" />
            </app-chart-card>
            <app-chart-card heading="Mensajes por canal" subtitle="Recibidos en el periodo" [table]="listTable('Canal', d.channels)">
              <app-bar-list [items]="items(d.channels, d.kpis.inbound.value)" />
            </app-chart-card>
          </div>

          <app-chart-card heading="Agentes de IA" subtitle="Respuestas enviadas, conversaciones atendidas y derivaciones a personas"
                          [table]="agentsTable()">
            <app-bar-list [items]="agentItems()" color="var(--chart-2)" empty="Tus agentes aún no han respondido en este periodo" />
          </app-chart-card>
          } @else {
            <app-empty-state title="Sin mensajes en este periodo" text="Cuando te escriban verás la actividad, los horarios y la velocidad de respuesta.">
              @if (can('settings')) { <a class="btn btn-secondary" routerLink="/settings">Revisar canales</a> }
            </app-empty-state>
          }
          }
          @case ('calls') {
            <section class="tiles tiles-3">
              @for (t of callTiles; track t.key; let i = $index) {
                <ng-container *ngTemplateOutlet="tileTpl; context: { t: t, k: callKpi(t.key, d.kpis[t.key]), i: i }" />
              }
            </section>
          }
          @case ('team') { <app-user-performance-card [range]="range()" [channel]="channel()" /> }
          @case ('costs') { <app-message-costs-card [range]="range()" /> }
          @case ('reports') { <app-pinned-reports-card /> }
          @case ('sales') {
          @if (d.channel) { <p class="muted note">Las ventas no se filtran por canal.</p> }
          @if (d.pipeline.open || d.outcomes.won || d.outcomes.lost) {
          <div class="grid g-11">
            <app-chart-card heading="Embudo de oportunidades" subtitle="Abiertas por etapa, con su valor" [table]="funnelTable()">
              <dl class="stats inline">
                <div><dt>En el embudo</dt><dd>{{ money(d.pipeline.openValue) }}</dd></div>
                <div><dt>Según probabilidad</dt><dd>{{ money(d.pipeline.weightedValue) }}</dd></div>
                <div><dt>Tasa de cierre</dt><dd>{{ d.kpis.conversionRate.value }}%</dd></div>
              </dl>
              <app-funnel [steps]="funnelSteps()" />
            </app-chart-card>
            <app-chart-card heading="Ganadas y perdidas" [subtitle]="'Negocios cerrados por ' + bucketWord()" [table]="outcomeTable()">
              <app-time-chart type="columns" [labels]="d.range.buckets" [series]="outcomeSeries()" ariaLabel="Ganadas y perdidas" />
            </app-chart-card>
          </div>
          <div class="grid g-11">
            <app-chart-card heading="Ingresos ganados" [subtitle]="'Valor cerrado por ' + bucketWord()" [table]="outcomeTable()">
              <app-time-chart [labels]="d.range.buckets" [series]="wonSeries()" format="money" ariaLabel="Ingresos ganados" />
            </app-chart-card>
            <app-chart-card heading="Motivos de pérdida" subtitle="Por qué se cayeron los negocios" [table]="listTable('Motivo', d.outcomes.lostReasons)">
              <app-bar-list [items]="items(d.outcomes.lostReasons, d.outcomes.lost)" color="var(--chart-3)" empty="No se perdió ningún negocio" />
            </app-chart-card>
          </div>
          } @else {
            <app-empty-state title="Aún no hay oportunidades" text="Crea la primera en Seguimiento y aquí verás el embudo, lo ganado y lo perdido.">
              @if (can('leads')) { <a class="btn btn-secondary" routerLink="/leads">Ir a Seguimiento</a> }
            </app-empty-state>
          }
          }
          @case ('growth') {
          @if (d.channel) { <p class="muted note">Los contactos se filtran por el canal elegido; el resto, no.</p> }
          <div class="grid g-111">
            <app-chart-card heading="Origen de contactos" subtitle="Altas nuevas por fuente" [table]="listTable('Origen', d.sources)">
              <app-bar-list [items]="items(d.sources, d.kpis.newContacts.value)" />
            </app-chart-card>
            <app-chart-card heading="Prospección" subtitle="Empresas encontradas hasta convertirse en contacto" [table]="listTable('Paso', prospectSteps())">
              <app-funnel [steps]="prospectSteps()" />
            </app-chart-card>
            <app-chart-card heading="Etiquetas más usadas" subtitle="Entre los contactos nuevos" [table]="listTable('Etiqueta', d.tags)">
              <app-bar-list [items]="items(d.tags)" color="var(--chart-2)" empty="Sin etiquetas en este periodo" />
            </app-chart-card>
          </div>

          <div class="minis">
            <div class="mini" style="--i:13">
              <span class="mini-icon"><lucide-icon [img]="Megaphone" [size]="18" [strokeWidth]="2.4" /></span>
              <span class="mini-label">Campañas enviadas</span>
              <strong><app-count-up [value]="d.marketing.campaigns.sent" /></strong>
              <span class="muted">{{ num(d.marketing.campaigns.recipients) }} destinatarios</span>
            </div>
            <div class="mini" style="--i:14">
              <span class="mini-icon"><lucide-icon [img]="HeartPulse" [size]="18" [strokeWidth]="2.4" /></span>
              <span class="mini-label">Mensajes de recuperación</span>
              <strong><app-count-up [value]="d.marketing.recovery.sent" /></strong>
              <span class="muted" [class.warn]="d.marketing.recovery.failed > 0">{{ d.marketing.recovery.failed }} fallidos</span>
            </div>
            <div class="mini" style="--i:15">
              <span class="mini-icon"><lucide-icon [img]="FileText" [size]="18" [strokeWidth]="2.4" /></span>
              <span class="mini-label">Envíos de formularios</span>
              <strong><app-count-up [value]="d.marketing.forms.submissions" /></strong>
              <span class="muted">{{ d.marketing.forms.top[0]?.label || 'Sin envíos' }}</span>
            </div>
            <div class="mini" style="--i:16">
              <span class="mini-icon"><lucide-icon [img]="CalendarCheck" [size]="18" [strokeWidth]="2.4" /></span>
              <span class="mini-label">Asistentes a eventos</span>
              <strong><app-count-up [value]="d.marketing.events.attendees" /></strong>
              <span class="muted">{{ d.marketing.events.checkedIn }} ingresaron · {{ d.marketing.events.registrations }} registros</span>
            </div>
            <div class="mini" style="--i:17">
              <span class="mini-icon"><lucide-icon [img]="Telescope" [size]="18" [strokeWidth]="2.4" /></span>
              <span class="mini-label">Empresas prospectadas</span>
              <strong><app-count-up [value]="d.prospecting.found" /></strong>
              <span class="muted">{{ d.prospecting.converted }} convertidas</span>
            </div>
            <div class="mini" style="--i:18">
              <span class="mini-icon"><lucide-icon [img]="ShieldBan" [size]="18" [strokeWidth]="2.4" /></span>
              <span class="mini-label">Bajas (no contactar)</span>
              <strong><app-count-up [value]="d.marketing.suppression.added" /></strong>
              <span class="muted">en el periodo</span>
            </div>
          </div>
          }
          }
          </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .page { width: 100%; box-sizing: border-box; padding: 32px 40px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; flex-wrap: wrap; margin-bottom: 24px; }
    .page-title { font-family: var(--font-heading); font-size: 28px; font-weight: 700; margin: 0 0 4px; }
    .page-subtitle { color: var(--color-text-muted); font-size: 14px; margin: 0; }
    .filters { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .seg { display: inline-flex; background: var(--color-white); border-radius: var(--radius-pill); padding: 4px; box-shadow: var(--shadow-sm); }
    .seg button { border: 0; background: transparent; padding: 8px 14px; border-radius: var(--radius-pill); font: 600 13px var(--font-base);
      color: var(--color-text-muted); cursor: pointer; transition: all var(--transition-fast); white-space: nowrap; }
    .seg button:hover { color: var(--color-text-main); }
    .seg button.on { background: var(--color-text-main); color: var(--color-white); box-shadow: var(--shadow-md); }
    .channel { width: auto; min-width: 180px; background-color: var(--color-white); box-shadow: var(--shadow-sm); border-color: transparent; }
    .refresh.spin lucide-icon { animation: spin 0.9s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }

    .content { transition: opacity var(--transition-smooth); }
    .content.stale { opacity: 0.55; pointer-events: none; }

    .attention { padding: 20px 24px; margin-bottom: 20px; }
    .attention h2 { margin: 0 0 8px; font-size: 16px; }
    .attention ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 4px 20px; }
    .attention a { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 4px 10px; margin: 0 -10px; border-radius: var(--radius-sm); color: var(--color-text-main); font-size: 14px; text-decoration: none; }
    .attention a:hover { background: var(--color-bg-app); }
    .attention strong { font-family: var(--font-heading); font-size: 20px; }
    .att-icon { display: flex; color: var(--color-brand); }
    .att-text { flex: 1; min-width: 0; }
    .att-go { display: flex; color: var(--color-text-muted); }
    .tabs { display: flex; gap: 4px; margin: 24px 0 16px; border-bottom: 1px solid var(--color-border); overflow-x: auto; scrollbar-width: none; }
    .tabs button { min-height: 44px; padding: 0 16px; border: 0; border-bottom: 2px solid transparent; background: none; font: 600 14px var(--font-base); color: var(--color-text-subtle); cursor: pointer; white-space: nowrap; }
    .tabs button:hover { color: var(--color-text-main); }
    .tabs button.on { border-bottom-color: var(--color-brand); color: var(--color-text-main); }
    .tabs button:focus-visible { outline-offset: -3px !important; }
    .note { margin: 0 0 12px; }
    .stats.inline { margin-bottom: 16px; }
    #dash-panel:focus-visible { outline-offset: 6px; }

    dl { margin: 0; display: flex; flex-direction: column; gap: 6px; }
    dl div { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; }
    dt { color: var(--color-text-muted); display: inline-flex; align-items: center; gap: 6px; }
    dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
    dd.warn, .muted.warn { color: var(--color-error-text); }
    .pill { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: var(--radius-pill); font-size: 12px; font-weight: 600;
      background: var(--color-bg-light); color: var(--color-text-muted); }
    .pill.up { background: color-mix(in srgb, var(--color-success) 14%, transparent); color: var(--color-success-text); }
    .pill.down { background: color-mix(in srgb, var(--color-error) 12%, transparent); color: var(--color-error-text); }
    .tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 8px; }
    .tiles.tiles-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .tile { display: flex; flex-direction: column; gap: 8px; background: var(--color-white); border-radius: var(--radius-lg); padding: 18px 18px 12px;
      box-shadow: var(--shadow-sm); text-decoration: none; color: inherit; min-width: 0;
      transition: transform var(--transition-smooth), box-shadow var(--transition-smooth);
      animation: fadeInUp 0.6s var(--transition-smooth) backwards; animation-delay: calc(var(--i) * 50ms + 0.12s); }
    a.tile[href]:hover { transform: translateY(-4px); box-shadow: var(--shadow-lg); }
    .tile-head { display: flex; align-items: center; gap: 8px; }
    .tile-icon { width: 32px; height: 32px; border-radius: 10px; background: var(--color-bg-light); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .tile-label { font-size: 12px; font-weight: 600; color: var(--color-text-muted); line-height: 1.2; }
    .tile-value { font-family: var(--font-heading); font-size: 26px; font-weight: 700; }
    .tile-foot { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .muted { font-size: 12px; color: var(--color-text-muted); }

    .grid { display: grid; gap: 20px; margin-bottom: 20px; }
    .g-21 { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
    .g-11 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .g-111 { grid-template-columns: repeat(3, minmax(0, 1fr)); }

    .minis { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 16px; }
    .mini { display: flex; flex-direction: column; gap: 4px; background: var(--color-white); border-radius: var(--radius-lg); padding: 18px; box-shadow: var(--shadow-sm);
      animation: fadeInUp 0.6s var(--transition-smooth) backwards; animation-delay: calc(var(--i) * 40ms); min-width: 0; }
    .mini-icon { color: var(--chart-1); margin-bottom: 4px; }
    .mini-label { font-size: 12px; font-weight: 600; color: var(--color-text-muted); }
    .mini strong { font-family: var(--font-heading); font-size: 24px; }
    .mini .muted { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    .skeleton { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
    .sk { height: 150px; border-radius: var(--radius-lg); background: linear-gradient(90deg, var(--color-bg-light), var(--color-white), var(--color-bg-light));
      background-size: 200% 100%; animation: shimmer 1.3s ease-in-out infinite; }
    .sk-wide { grid-column: span 3; height: 320px; }
    .sk-tall { grid-column: span 1; height: 320px; }
    @keyframes shimmer { to { background-position: -200% 0; } }
    .empty-state { text-align: center; }

    @media (max-width: 1280px) {
      .minis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 1100px) {
      .g-21, .g-111 { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 900px) {
      .g-11 { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 768px) {
      .page { padding: 20px 16px; }
      .page-title { font-size: 22px; }
      .tile app-sparkline { display: none; }
      .tile { padding: 14px; }
      .filters { width: 100%; }
      .seg { flex: 1 1 100%; overflow-x: auto; }
      .seg button { flex: 1; padding: 8px 10px; min-height: 40px; }
      .channel { flex: 1; min-width: 0; }
      .tiles, .minis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .tiles.tiles-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .tile-value { font-size: 22px; }
      .skeleton { grid-template-columns: repeat(2, 1fr); }
      .sk-wide, .sk-tall { grid-column: span 2; }
    }
    @media (prefers-reduced-motion: reduce) {
      .tile, .mini, .sk, .refresh.spin lucide-icon { animation: none; }
    }
  `],
})
export class DashboardComponent implements OnInit {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private permissions = inject(PermissionsService);

  readonly RefreshCw = RefreshCw; readonly ArrowUpRight = ArrowUpRight; readonly Rocket = Rocket;
  readonly Megaphone = Megaphone; readonly HeartPulse = HeartPulse; readonly FileText = FileText;
  readonly CalendarCheck = CalendarCheck; readonly Telescope = Telescope; readonly ShieldBan = ShieldBan;

  readonly tiles = TILES;
  readonly callTiles = CALL_TILES;
  readonly callKpi = callKpi;
  readonly ranges: { key: AnalyticsRange; label: string }[] = [
    { key: '7d', label: '7 días' }, { key: '30d', label: '30 días' },
    { key: '90d', label: '90 días' }, { key: '12m', label: '12 meses' },
  ];
  readonly channels: { key: AnalyticsChannel; label: string }[] = [
    { key: '', label: 'Todos los canales' }, { key: 'whatsapp', label: 'WhatsApp' },
    { key: 'instagram', label: 'Instagram' }, { key: 'messenger', label: 'Messenger' },
    { key: 'email', label: 'Correo' },
  ];

  data = signal<DashboardAnalytics | null>(null);
  loading = signal(true);
  error = signal('');
  range = signal<AnalyticsRange>('30d');
  /** Los costos de mensajes solo los ve el administrador (HU18). */
  isAdmin = computed(() => this.auth.currentUser()?.role === 'TENANT_ADMIN');
  channel = signal<AnalyticsChannel>('');
  private requestId = 0;

  /** Lo que espera a una persona, cada cosa con su enlace ya filtrado (HU144). */
  attention = computed(() => {
    const a = this.data()?.alerts;
    if (!a) return [];
    const one = (n: number, s: string, p: string) => (n === 1 ? s : p);
    return [
      { key: 'chats', module: 'inbox', icon: Hand, count: a.escalated, text: one(a.escalated, 'chat espera a una persona', 'chats esperan a una persona'), route: '/inbox', params: { filtro: 'unassigned' } },
      { key: 'unread', module: 'inbox', icon: MessageCircle, count: a.unread, text: one(a.unread, 'chat sin leer', 'chats sin leer'), route: '/inbox', params: { filtro: 'unread' } },
      { key: 'tasks', module: 'leads', icon: ListTodo, count: a.overdueTasks, text: one(a.overdueTasks, 'seguimiento vencido', 'seguimientos vencidos'), route: '/leads', params: { overdue: 1 } },
      { key: 'closing', module: 'leads', icon: CalendarClock, count: a.closingSoon ?? 0, text: one(a.closingSoon ?? 0, 'oportunidad por cerrar esta semana', 'oportunidades por cerrar esta semana'), route: '/leads', params: { closing: 1 } },
    ].filter((x) => x.count > 0 && this.can(x.module));
  });

  /** Cuenta sin nada que medir: en vez de gráficos vacíos, qué hacer. */
  starting = computed(() => {
    const d = this.data();
    if (!d || d.channel) return false;
    return !this.tiles.some((t) => d.kpis[t.key]?.value || d.kpis[t.key]?.previous) && !d.pipeline.open && !d.outcomes.lost;
  });

  private picked = signal<Tab>(readTab());
  tabs = computed<{ key: Tab; label: string }[]>(() => {
    const all: { key: Tab; label: string; show?: boolean }[] = [
      { key: 'chats', label: 'Conversaciones' },
      { key: 'sales', label: 'Ventas' },
      { key: 'growth', label: 'Marketing' },
      { key: 'calls', label: 'Llamadas', show: this.can('calls') },
      { key: 'team', label: 'Equipo' },
      { key: 'costs', label: 'Costos', show: this.isAdmin() },
      { key: 'reports', label: 'Mis reportes' },
    ];
    return all.filter((t) => t.show !== false);
  });
  tab = computed<Tab>(() => (this.tabs().some((t) => t.key === this.picked()) ? this.picked() : 'chats'));

  setTab(key: Tab) {
    this.picked.set(key);
    try { localStorage.setItem(TAB_KEY, key); } catch { /* sin almacenamiento */ }
  }

  /** Flechas, Inicio y Fin entre pestañas. */
  onTabKey(e: KeyboardEvent) {
    const list = this.tabs().map((t) => t.key);
    const at = list.indexOf(this.tab());
    const next = { ArrowRight: (at + 1) % list.length, ArrowLeft: (at - 1 + list.length) % list.length, Home: 0, End: list.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    this.setTab(list[next]);
    document.getElementById(`dash-tab-${list[next]}`)?.focus();
  }

  firstName = computed(() => {
    const u = this.auth.currentUser();
    return (u?.name || u?.email || '').split(' ')[0].split('@')[0];
  });

  periodText = computed(() => ({
    '7d': 'en los últimos 7 días', '30d': 'en los últimos 30 días',
    '90d': 'en los últimos 90 días', '12m': 'en los últimos 12 meses',
  })[this.range()]);

  channelText = computed(() => {
    const c = this.channels.find((x) => x.key === this.channel());
    return this.channel() && c ? ` en ${c.label}` : '';
  });

  bucketWord = computed(() => (this.data()?.range.bucket === 'month' ? 'mes' : 'día'));

  activitySeries = computed<VizSeries[]>(() => {
    const a = this.data()?.activity;
    if (!a) return [];
    return [
      { name: 'Recibidos', color: 'var(--chart-1)', data: a.inbound },
      { name: 'Respondidos por IA', color: 'var(--chart-2)', data: a.ai },
      { name: 'Respondidos por personas', color: 'var(--chart-3)', data: a.human },
    ];
  });

  outcomeSeries = computed<VizSeries[]>(() => {
    const d = this.data();
    if (!d) return [];
    return [
      { name: 'Ganadas', color: 'var(--chart-1)', data: d.kpis.wonDeals.series },
      { name: 'Perdidas', color: 'var(--chart-3)', data: d.outcomes.lostSeries },
    ];
  });

  wonSeries = computed<VizSeries[]>(() => {
    const d = this.data();
    return d ? [{ name: 'Ingresos ganados', color: 'var(--chart-1)', data: d.kpis.wonValue.series }] : [];
  });

  funnelSteps = computed(() =>
    (this.data()?.funnel ?? []).map((f) => ({ label: f.label, count: f.count, value: f.value ?? 0 })));

  prospectSteps = computed(() => {
    const p = this.data()?.prospecting;
    if (!p) return [];
    return [
      { label: 'Encontradas', count: p.found },
      { label: 'Investigadas', count: p.researched },
      { label: 'Con material', count: p.withMaterial },
      { label: 'Contactadas', count: p.contacted },
      { label: 'Convertidas', count: p.converted },
    ];
  });

  agentItems = computed<VizItem[]>(() => (this.data()?.agents ?? []).map((a) => ({
    label: a.name,
    value: a.replies,
    sub: `${a.conversations} conv. · ${a.handoffs} deriv.`,
  })));

  activityTable = computed<VizTable | null>(() => {
    const d = this.data();
    if (!d) return null;
    return {
      head: ['Fecha', 'Recibidos', 'IA', 'Personas'],
      rows: d.range.buckets.map((b, i) => [bucketLabel(b, true), d.activity.inbound[i], d.activity.ai[i], d.activity.human[i]]),
    };
  });

  heatTable = computed<VizTable | null>(() => {
    const d = this.data();
    if (!d) return null;
    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    return {
      head: ['Día', ...Array.from({ length: 24 }, (_, h) => `${h} h`)],
      rows: d.heatmap.map((row, i) => [days[i], ...row]),
    };
  });

  agentsTable = computed<VizTable | null>(() => {
    const d = this.data();
    if (!d?.agents.length) return null;
    return {
      head: ['Agente', 'Respuestas', 'Conversaciones', 'Derivaciones'],
      rows: d.agents.map((a) => [a.name, a.replies, a.conversations, a.handoffs]),
    };
  });

  funnelTable = computed<VizTable | null>(() => {
    const d = this.data();
    if (!d) return null;
    return {
      head: ['Etapa', 'Oportunidades', 'Valor', 'Probabilidad'],
      rows: d.funnel.map((f) => [f.label, f.count, this.money(f.value ?? 0), `${f.probability}%`]),
    };
  });

  outcomeTable = computed<VizTable | null>(() => {
    const d = this.data();
    if (!d) return null;
    return {
      head: ['Fecha', 'Ganadas', 'Perdidas', 'Valor ganado'],
      rows: d.range.buckets.map((b, i) => [
        bucketLabel(b, true), d.kpis.wonDeals.series[i], d.outcomes.lostSeries[i] ?? 0, this.money(d.kpis.wonValue.series[i]),
      ]),
    };
  });

  ngOnInit() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
      if (this.ranges.some((r) => r.key === saved.range)) this.range.set(saved.range);
      if (this.channels.some((c) => c.key === saved.channel)) this.channel.set(saved.channel);
    } catch { /* preferencias opcionales */ }
    this.load();
  }

  setRange(r: AnalyticsRange) {
    if (r === this.range()) return;
    this.range.set(r);
    this.saveAndLoad();
  }

  setChannel(c: AnalyticsChannel) {
    this.channel.set(c);
    this.saveAndLoad();
  }

  private saveAndLoad() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ range: this.range(), channel: this.channel() }));
    } catch { /* sin almacenamiento */ }
    this.load();
  }

  load() {
    const id = ++this.requestId;
    this.loading.set(true);
    this.error.set('');
    const params: Record<string, string> = { range: this.range(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
    if (this.channel()) params['channel'] = this.channel();
    this.http.get<DashboardAnalytics>(`${API}/dashboard/analytics`, { params }).subscribe({
      next: (d) => {
        if (id !== this.requestId) return;
        this.data.set(d);
        this.loading.set(false);
      },
      error: (err) => {
        if (id !== this.requestId) return;
        this.error.set(err?.error?.message || 'No se pudo cargar el resumen');
        this.loading.set(false);
      },
    });
  }

  can(module: string): boolean { return this.permissions.can(module); }

  saludo(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    return h < 20 ? 'Buenas tardes' : 'Buenas noches';
  }

  listTable(name: string, list: { label: string; count: number }[]): VizTable | null {
    return list.length ? { head: [name, 'Cantidad'], rows: list.map((b) => [b.label, b.count]) } : null;
  }

  items(list: Breakdown[], total?: number): VizItem[] {
    return list.map((b) => ({
      label: b.label,
      value: b.count,
      sub: total ? `${Math.round((b.count / total) * 100)}%` : undefined,
    }));
  }

  trendIcon(delta: number | null) {
    if (!delta) return Minus;
    return delta > 0 ? TrendingUp : TrendingDown;
  }

  deltaText(delta: number | null): string {
    if (delta === null) return 'Sin datos previos';
    return `${delta > 0 ? '+' : ''}${delta}%`;
  }

  fmt(v: number, f: VizFormat) { return formatValue(v, f); }
  money(v: number) { return formatValue(v, 'money'); }
  num(v: number) { return formatValue(v); }
  minutes(m: number | null) { return formatMinutes(m); }
}

