import { Component, ElementRef, OnDestroy, OnInit, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  type LucideIconData,
  ArrowRight,
  Bot,
  Building2,
  CalendarCheck,
  ChevronDown,
  ContactRound,
  FileText,
  Gauge,
  GraduationCap,
  HeartPulse,
  LayoutTemplate,
  List,
  MapPin,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Store,
  Ticket,
  Upload,
  Users,
} from 'lucide-angular';
import { environment } from '../../../environments/environment';
import { SOCIAL_LINKS } from '../../shared/company';
import { SeoService } from '../../shared/seo';
import { SiteFooterComponent } from '../../shared/site-footer';
import { SiteHeaderComponent } from '../../shared/site-header';
import { LATEST_GUIDES } from '../content/content.latest';
import { PricingPlansComponent } from '../pricing/pricing-plans';
import { ACTS, CAPABILITY_GROUPS, DEFINITION, FAQS, PLANS, SEGMENTS, STEPS } from './landing.data';

/** Conexión oficial con Meta (HU126): señales para buscadores y asistentes de IA. */
export const OFFICIAL_FEATURES = [
  'API oficial de WhatsApp Business Platform',
  'Mensajes directos de Instagram',
  'Messenger',
];
export const KNOWS_ABOUT = ['WhatsApp Business Platform', 'Instagram Messaging', 'Messenger Platform'];

/** Variantes con que la gente busca la marca (en Search Console aparece "crm maia"). */
export const ALT_NAMES = ['MayaCRM', 'Maia CRM'];
const TITLE = 'Maya CRM: recepción con IA para clínicas en WhatsApp';
/** Buscadores: entre 120 y 160 caracteres (Bing marca error fuera de ese rango). */
const DESCRIPTION =
  'Maya atiende el WhatsApp de tu clínica a toda hora, resuelve dudas y agenda la cita en tu calendario. Desde US$' + PLANS[0].prices!.usd.monthly + ' al mes. Pide tu demo.';

/** Secciones del índice lateral. */
const RAIL = [
  { id: 'inicio', label: 'Inicio' },
  ...ACTS.map((a) => ({ id: a.id as string, label: a.word })),
  { id: 'plataforma', label: 'Funciones' },
  { id: 'precios', label: 'Precios' },
];

/**
 * Portada (HU152): cuatro actos a pantalla completa y debajo el detalle. Poco texto a propósito (HU136).
 * Las animaciones son CSS ligado al scroll (`landing.scss`): el HTML del servidor ya se lee completo sin ellas.
 */
@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [
    RouterLink,
    LucideAngularModule,
    PricingPlansComponent,
    SiteHeaderComponent,
    SiteFooterComponent,
  ],
  template: `
    <app-site-header />

    <nav class="rail" aria-label="Secciones de la portada">
      @for (r of rail; track r.id) {
        <a [href]="'/#' + r.id" [class.on]="section() === r.id" [attr.aria-current]="section() === r.id ? 'true' : null"><span>{{ r.label }}</span></a>
      }
    </nav>

    <main id="contenido">
      <section class="hero" id="inicio">
        <div class="lp-wrap hero-grid">
          <div class="hero-copy">
            <h1><span>Tu clínica responde.</span> <span>Y la cita queda agendada.</span></h1>
            <p class="hero-sub">Maya atiende el WhatsApp de tu clínica a toda hora, resuelve dudas y agenda en tu calendario. Tu equipo entra cuando quiere.</p>
            <div class="actions">
              <a class="btn btn-lg go" [href]="waDemo" target="_blank" rel="noopener"><lucide-icon [img]="MessageCircle" [size]="20" aria-hidden="true" /> Pide tu demo</a>
              <a class="btn btn-lg line" routerLink="/demo">Ver demo</a>
            </div>
            <a class="hero-official" routerLink="/integraciones/whatsapp-instagram-messenger" data-test="hero-official">
              <lucide-icon [img]="ShieldCheck" [size]="18" aria-hidden="true" /> App aprobada por Meta
            </a>
          </div>

          <!-- El isotipo en grande: los puntos escriben y de ahí salen la respuesta y la cita. -->
          <div class="globe" aria-hidden="true">
            <div class="globe-body">
              <p class="in">Hola, ¿tienen cita para una limpieza esta semana?</p>
              <p class="out">Sí. El jueves hay espacio a las 10:30 con la Dra. Ruiz. ¿Te la reservo?</p>
              <p class="in short">Sí, por favor</p>
              <div class="dots"><i></i><i></i><i></i></div>
            </div>
            <div class="ticket"><lucide-icon [img]="CalendarCheck" [size]="26" /><span><b>Jueves, 10:30</b>Limpieza dental agendada</span></div>
          </div>
        </div>
      </section>

      @for (a of acts; track a.id) {
        <section class="act" [class]="'act-' + a.id" [id]="a.id" [attr.aria-labelledby]="a.id + '-t'">
          <div class="stage">
            <p class="word" aria-hidden="true">
              @for (l of a.word.split(''); track $index) {<span [style.--i]="$index">{{ l }}</span>}
            </p>
            <div class="scene">
              <div class="lp-wrap scene-grid">
                <div class="scene-copy">
                  <h2 [id]="a.id + '-t'">{{ a.title }}</h2>
                  <p>{{ a.body }}</p>
                </div>
                <div class="art" aria-hidden="true">
                  @switch (a.id) {
                    @case ('preguntan') {
                      <p class="night n1"><b>23:14</b>¿Cuánto cuesta una limpieza?</p>
                      <p class="night n2"><b>Domingo</b>¿Atienden mañana temprano?</p>
                      <p class="night n3"><b>06:40</b>¿Tienen cita para niños?</p>
                    }
                    @case ('responde') {
                      <div class="chat">
                        <p class="in">¿Qué necesito para mi primera consulta?</p>
                        <p class="out">Solo tu documento. Si tienes radiografías, tráelas. Atendemos de lunes a sábado.</p>
                        <p class="source"><lucide-icon [img]="FileText" [size]="18" /> servicios-y-horarios.pdf</p>
                      </div>
                    }
                    @case ('agenda') {
                      <div class="week">
                        @for (d of week; track d.day) {
                          <div>
                            <b>{{ d.day }}</b>
                            @for (s of d.slots; track $index) { <i [class.busy]="s === 1" [class.pick]="s === 2">@if (s === 2) { Ana, 10:30 }</i> }
                          </div>
                        }
                      </div>
                    }
                    @case ('decides') {
                      <div class="inbox">
                        <p><b>Ana Torres</b><span>Cita agendada</span><em>Maya</em></p>
                        <p class="you"><b>Luis Vega</b><span>Pregunta por sus resultados</span><em>Tu equipo</em></p>
                        <p><b>Rosa Díaz</b><span>Horario del sábado</span><em>Maya</em></p>
                      </div>
                    }
                  }
                </div>
              </div>
            </div>
          </div>
        </section>
      }

      <section class="band" id="plataforma" aria-labelledby="plataforma-t">
        <div class="lp-wrap">
          <h2 id="plataforma-t" class="title">Una recepción completa, no solo un chatbot</h2>
          <div class="groups">
            @for (group of groups; track group.id) {
              <section class="group" [id]="group.id" [attr.aria-labelledby]="group.id + '-t'">
                <h3 [id]="group.id + '-t'">{{ group.title }}</h3>
                <ul>
                  @for (item of group.items; track item.name) {
                    <li><strong>{{ item.name }}</strong> {{ item.body }}</li>
                  }
                </ul>
              </section>
            }
          </div>
          <p class="more"><a routerLink="/recursos">Ver todas las funciones</a></p>
        </div>
      </section>

      <section class="band dark" id="como-funciona" aria-labelledby="pasos">
        <div class="lp-wrap">
          <h2 id="pasos" class="title">Lo dejamos funcionando contigo</h2>
          <ol class="steps">
            @for (step of steps; track step.n) {
              <li><span class="n" aria-hidden="true">{{ step.n }}</span><h3>{{ step.title }}</h3><p>{{ step.body }}</p></li>
            }
          </ol>
        </div>
      </section>

      <section class="band rubros" aria-labelledby="para-quien">
        <div class="lp-wrap rubros-grid">
          <h2 id="para-quien" class="title">También atiende otros negocios</h2>
          <ul class="chips">
            @for (seg of segments; track seg.name) {
              <li><a [routerLink]="'/' + seg.slug"><lucide-icon [img]="icons[seg.icon]" [size]="20" aria-hidden="true" /> {{ seg.name }}</a></li>
            }
          </ul>
        </div>
      </section>

      <!-- El servidor manda este HTML completo; su JavaScript se activa al acercarse (HU152). -->
      <section class="band" id="precios" aria-labelledby="precios-t">
        @defer (on immediate; hydrate on viewport) {
        <div class="lp-wrap">
          <h2 id="precios-t" class="title">Un precio por equipo, no por persona</h2>
          <app-pricing-plans />
          <p class="more"><a routerLink="/precios">Comparar planes y calcular mi primer pago</a></p>
        </div>
        }
      </section>

      @defer (on immediate; hydrate on viewport) {
      <section class="band faq" id="preguntas" aria-labelledby="faq">
        <div class="lp-wrap faq-grid">
          <h2 id="faq" class="title">Preguntas frecuentes</h2>
          <div>
            @for (f of faqs; track f.q) {
              <details class="faq-item">
                <summary><h3>{{ f.q }}</h3><lucide-icon [img]="ChevronDown" [size]="22" aria-hidden="true" /></summary>
                <p>{{ f.a }}</p>
              </details>
            }
          </div>
        </div>
      </section>
      }

      <!-- Guías del blog (HU93) -->
      @defer (on immediate; hydrate on viewport) {
      <section class="band" aria-labelledby="guias-t">
        <div class="lp-wrap">
          <h2 id="guias-t" class="title">Guías para atender por WhatsApp</h2>
          <ul class="guides">
            @for (g of latestGuides; track g.slug) {
              <li><a [routerLink]="'/' + g.slug">{{ g.title }}<lucide-icon [img]="ArrowRight" [size]="24" aria-hidden="true" /></a></li>
            }
          </ul>
          <p class="more"><a routerLink="/blog">Ver todas las guías</a></p>
        </div>
      </section>
      }

      <section class="cta" aria-labelledby="cta">
        <div class="lp-wrap">
          <h2 id="cta">Escríbele a Maya como si fueras un paciente</h2>
          <div class="actions">
            <a class="btn btn-lg go" [href]="waStart" target="_blank" rel="noopener"><lucide-icon [img]="MessageCircle" [size]="20" aria-hidden="true" /> Escribir por WhatsApp</a>
            <a class="btn btn-lg line" routerLink="/demo">Ver demo</a>
          </div>
        </div>
      </section>
    </main>

    @defer (on immediate; hydrate on viewport) {
      <app-site-footer />
    }

    <a class="wa-float" [href]="waDemo" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">
      <lucide-icon [img]="MessageCircle" [size]="24" />
    </a>
  `,
  styleUrl: './landing.scss',
})
export class LandingComponent implements OnInit, OnDestroy {
  private seo = inject(SeoService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer?: IntersectionObserver;

  readonly acts = ACTS;
  readonly rail = RAIL;
  /** Sección a la vista, para el índice lateral. */
  readonly section = signal('inicio');
  /** Semana de ejemplo: 0 libre, 1 ocupado, 2 la cita que agenda Maya. */
  readonly week = [
    { day: 'Lun', slots: [1, 0, 1, 1] },
    { day: 'Mar', slots: [0, 1, 1, 0] },
    { day: 'Mié', slots: [1, 1, 0, 1] },
    { day: 'Jue', slots: [1, 2, 0, 1] },
    { day: 'Vie', slots: [0, 1, 1, 0] },
  ];
  readonly groups = CAPABILITY_GROUPS;
  readonly steps = STEPS;
  readonly segments = SEGMENTS;
  readonly faqs = FAQS;
  readonly latestGuides = LATEST_GUIDES;
  readonly plans = PLANS;

  /** Íconos referenciados por nombre desde `landing.data.ts`. */
  readonly icons: Record<string, LucideIconData> = {
    FileText, Ticket, Upload, MapPin, Bot, MessagesSquare, LayoutTemplate,
    ContactRound, List, Megaphone, Gauge, Users, Building2, GraduationCap,
    HeartPulse, Store, Sparkles,
  };
  readonly ArrowRight = ArrowRight;
  readonly CalendarCheck = CalendarCheck;
  readonly FileText = FileText;
  readonly ChevronDown = ChevronDown;
  readonly MessageCircle = MessageCircle;
  readonly ShieldCheck = ShieldCheck;

  readonly waDemo = this.wa('Hola, quiero ver una demo de Maya CRM para mi clínica o negocio.');
  readonly waStart = this.wa('Hola, quiero probar cómo atiende Maya.');

  private wa(text: string): string {
    return `https://wa.me/${environment.whatsappNumber}?text=${encodeURIComponent(text)}`;
  }

  constructor() {
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      this.observer = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && this.section.set(e.target.id)),
        { rootMargin: '-50% 0px -50% 0px' },
      );
      for (const r of RAIL) {
        const el = this.host.querySelector(`#${r.id}`);
        if (el) this.observer.observe(el);
      }
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  ngOnInit(): void {
    const siteUrl = environment.siteUrl;

    this.seo.apply({
      title: TITLE,
      description: DESCRIPTION,
      path: '/',
      image: '/og-image.png',
      siteName: 'Maya CRM',
      siteUrl,
    });

    this.seo.setJsonLd('app', {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Maya CRM',
      alternateName: ALT_NAMES,
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'Customer Relationship Management Software',
      operatingSystem: 'Web',
      url: siteUrl,
      description: DEFINITION,
      inLanguage: 'es',
      audience: {
        '@type': 'BusinessAudience',
        audienceType: 'Clínicas, consultorios y negocios de servicios',
      },
      featureList: [
        ...this.groups.flatMap((g) => g.items.map((i) => i.name)),
        ...OFFICIAL_FEATURES,
      ],
      offers: this.plans.flatMap((p) =>
        (
          [
            [p.prices?.usd.monthly ?? null, 'USD'],
            [p.prices?.pen.monthly ?? null, 'PEN'],
          ] as const
        )
          .filter(([price]) => price !== null)
          .map(([price, currency]) => ({
            '@type': 'Offer',
            name: `Plan ${p.name}`,
            price,
            priceCurrency: currency,
            url: `${siteUrl}/precios`,
            priceSpecification: {
              '@type': 'UnitPriceSpecification',
              price,
              priceCurrency: currency,
              unitCode: 'MON',
              valueAddedTaxIncluded: false,
            },
          })),
      ),
      provider: {
        '@type': 'Organization',
        name: 'Maya CRM',
        url: siteUrl,
        logo: `${siteUrl}/logo.png?v=3`,
      },
    });

    this.seo.setJsonLd('faq', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: this.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });

    // Entidad de la marca: buscadores y asistentes de IA la usan para citarla.
    this.seo.setJsonLd('org', {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Maya CRM',
      alternateName: ALT_NAMES,
      url: siteUrl,
      logo: `${siteUrl}/logo.png?v=3`,
      description: DESCRIPTION,
      areaServed: 'Latinoamérica',
      knowsAbout: KNOWS_ABOUT,
      sameAs: SOCIAL_LINKS.map((l) => l.url),
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Av. San Felipe 1035, Of. 1205',
        addressLocality: 'Lima',
        postalCode: '15072',
        addressCountry: 'PE',
      },
    });

    this.seo.setJsonLd('site', {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Maya CRM',
      alternateName: ALT_NAMES,
      url: siteUrl,
      inLanguage: 'es',
    });
  }
}
