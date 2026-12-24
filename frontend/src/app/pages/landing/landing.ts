import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  type LucideIconData,
  ArrowRight,
  Bot,
  Building2,
  ChevronDown,
  ContactRound,
  Eye,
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
import { ArtFunnelComponent, ArtInboxComponent } from './landing-art';
import { RevealDirective } from './reveal.directive';
import { CAPABILITY_GROUPS, DEFINITION, FAQS, PAINS, PLANS, SEGMENTS, STEPS } from './landing.data';

/** Conexión oficial con Meta (HU126): señales para buscadores y asistentes de IA. */
export const OFFICIAL_FEATURES = [
  'API oficial de WhatsApp Business Platform',
  'Mensajes directos de Instagram',
  'Messenger',
];
export const KNOWS_ABOUT = ['WhatsApp Business Platform', 'Instagram Messaging', 'Messenger Platform'];

/** Variantes con que la gente busca la marca (en Search Console aparece "crm maia"). */
export const ALT_NAMES = ['MayaCRM', 'Maia CRM'];
const TITLE = 'Maya CRM — CRM de ventas y marketing con WhatsApp e IA';
/** Buscadores: entre 120 y 160 caracteres (Bing marca error fuera de ese rango). */
const DESCRIPTION =
  'CRM con WhatsApp e IA para pymes: capta contactos, responde en segundos con agentes de IA y envía campañas. Desde US$' + PLANS[0].prices!.usd.monthly + ' al mes. Pide tu demo.';

/** Portada: poco texto a propósito (HU136); el detalle vive en `/precios` y en las páginas de funciones. */
@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [
    RouterLink,
    LucideAngularModule,
    RevealDirective,
    ArtInboxComponent,
    ArtFunnelComponent,
    PricingPlansComponent,
    SiteHeaderComponent,
    SiteFooterComponent,
  ],
  template: `
    <app-site-header />

    <main id="contenido">
      <section class="hero">
        <div class="lp-wrap hero-grid">
          <div>
            <h1>Responde al instante y vende más por <em>WhatsApp</em></h1>
            <p class="hero-sub">Tus contactos, chats y campañas en un solo CRM, con agentes de IA que contestan las 24 horas.</p>
            <div class="actions">
              <a class="btn btn-primary btn-lg" [href]="waDemo" target="_blank" rel="noopener"><lucide-icon [img]="MessageCircle" [size]="18" aria-hidden="true" /> Pide tu demo</a>
              <a class="btn btn-secondary btn-lg" routerLink="/demo"><lucide-icon [img]="Eye" [size]="18" aria-hidden="true" /> Ver demo</a>
            </div>
            <a class="hero-official" routerLink="/integraciones/whatsapp-instagram-messenger" data-test="hero-official">
              <lucide-icon [img]="ShieldCheck" [size]="16" aria-hidden="true" /> App aprobada por Meta
            </a>
          </div>
          <div class="hero-art" appReveal><app-art-inbox /></div>
        </div>
      </section>

      <section class="band alt" aria-labelledby="problema">
        <div class="lp-wrap">
          <h2 id="problema" class="title">¿Te suena?</h2>
          <div class="pains">
            @for (pain of pains; track pain.title) {
              <div><h3>{{ pain.title }}</h3><p>{{ pain.body }}</p></div>
            }
          </div>
        </div>
      </section>

      <section class="band" id="plataforma" aria-labelledby="plataforma-t">
        <div class="lp-wrap">
          <h2 id="plataforma-t" class="title">De desconocido a cliente, en un solo lugar</h2>
          <app-art-funnel class="funnel" />
          <div class="groups">
            @for (group of groups; track group.id) {
              <section class="group" [id]="group.id" [attr.aria-labelledby]="group.id + '-t'" appReveal>
                <h3 [id]="group.id + '-t'">{{ group.title }}</h3>
                <ul>
                  @for (item of group.items; track item.name) {
                    <li>
                      <lucide-icon [img]="icons[item.icon]" [size]="20" aria-hidden="true" />
                      <span><strong>{{ item.name }}</strong>{{ item.body }}</span>
                    </li>
                  }
                </ul>
              </section>
            }
          </div>
          <p class="more"><a routerLink="/recursos">Ver todas las funciones <lucide-icon [img]="ArrowRight" [size]="16" aria-hidden="true" /></a></p>
        </div>
      </section>

      <section class="band alt" id="como-funciona" aria-labelledby="pasos">
        <div class="lp-wrap">
          <h2 id="pasos" class="title">Lo dejamos funcionando contigo</h2>
          <ol class="steps">
            @for (step of steps; track step.n) {
              <li><span class="n" aria-hidden="true">{{ step.n }}</span><h3>{{ step.title }}</h3><p>{{ step.body }}</p></li>
            }
          </ol>
          <h3 class="who" id="para-quien">Hecho para negocios como el tuyo</h3>
          <ul class="chips">
            @for (seg of segments; track seg.name) {
              <li><a [routerLink]="'/' + seg.slug"><lucide-icon [img]="icons[seg.icon]" [size]="18" aria-hidden="true" /> {{ seg.name }}</a></li>
            }
          </ul>
        </div>
      </section>

      <section class="band" id="precios" aria-labelledby="precios-t">
        <div class="lp-wrap">
          <h2 id="precios-t" class="title">Un precio por equipo, no por vendedor</h2>
          <app-pricing-plans />
          <p class="more"><a routerLink="/precios">Comparar planes y calcular mi primer pago <lucide-icon [img]="ArrowRight" [size]="16" aria-hidden="true" /></a></p>
        </div>
      </section>

      <section class="band alt" id="preguntas" aria-labelledby="faq">
        <div class="lp-wrap narrow">
          <h2 id="faq" class="title">Preguntas frecuentes</h2>
          @for (f of faqs; track f.q) {
            <details class="faq-item">
              <summary>{{ f.q }}<lucide-icon [img]="ChevronDown" [size]="18" aria-hidden="true" /></summary>
              <p>{{ f.a }}</p>
            </details>
          }
        </div>
      </section>

      <!-- Guías del blog (HU93) -->
      <section class="band" aria-labelledby="guias-t">
        <div class="lp-wrap">
          <h2 id="guias-t" class="title">Guías para vender por WhatsApp</h2>
          <div class="guides">
            @for (g of latestGuides; track g.slug) {
              <a class="guide-card" [routerLink]="'/' + g.slug"><h3>{{ g.title }}</h3><lucide-icon [img]="ArrowRight" [size]="18" aria-hidden="true" /></a>
            }
          </div>
          <p class="more"><a routerLink="/blog">Ver todas las guías</a></p>
        </div>
      </section>

      <section class="cta" aria-labelledby="cta">
        <div class="lp-wrap">
          <h2 id="cta">Míralo funcionando con tu negocio</h2>
          <div class="actions">
            <a class="btn btn-lg cta-wa" [href]="waStart" target="_blank" rel="noopener"><lucide-icon [img]="MessageCircle" [size]="18" aria-hidden="true" /> Escribir por WhatsApp</a>
            <a class="btn btn-lg cta-ghost" routerLink="/demo">Ver demo</a>
          </div>
        </div>
      </section>
    </main>

    <app-site-footer />

    <a class="wa-float" [href]="waDemo" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">
      <lucide-icon [img]="MessageCircle" [size]="24" />
    </a>
  `,
  styles: [
    `
      :host { display: block; background: var(--color-white); }
      .lp-wrap { width: 100%; max-width: 1160px; margin: 0 auto; padding: 0 24px; box-sizing: border-box; }
      .narrow { max-width: 780px; }
      /* Las anclas del menú no deben quedar tapadas por la cabecera fija. */
      [id] { scroll-margin-top: 88px; }

      /* Aparición al scroll: el estado por defecto es visible; la clase que
         oculta la añade el navegador (ver reveal.directive.ts), así el HTML
         prerenderizado llega completo al buscador. */
      .reveal-armed { opacity: 0; transform: translateY(18px); transition: opacity 560ms cubic-bezier(0.16, 1, 0.3, 1), transform 560ms cubic-bezier(0.16, 1, 0.3, 1); }
      .reveal-in { opacity: 1; transform: none; }
      @media (prefers-reduced-motion: reduce) { .reveal-armed { opacity: 1; transform: none; transition: none; } }

      .hero { padding: 72px 0; background: radial-gradient(1000px 460px at 20% -160px, var(--color-brand-light), transparent 70%), var(--color-white); }
      .hero-grid { display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 56px; align-items: center; }
      h1 { font-size: clamp(36px, 5vw, 60px); line-height: 1.06; margin: 0 0 20px; font-weight: 700; text-wrap: balance; }
      h1 em { font-style: normal; color: var(--color-brand); }
      .hero-sub { max-width: 44ch; margin: 0 0 32px; font-size: 19px; line-height: 1.55; color: var(--color-text-muted); }
      .actions { display: flex; flex-wrap: wrap; gap: 12px; }
      .hero-official { display: inline-flex; align-items: center; gap: 8px; margin-top: 24px; font-size: 14px; font-weight: 600; color: var(--color-text-main); text-decoration: none; }
      .hero-official:hover { color: var(--color-brand); }
      .hero-official lucide-icon { color: var(--color-success); }

      .band { padding: 80px 0; }
      .alt { background: var(--color-bg-light); }
      .title { font-size: clamp(28px, 3.8vw, 40px); line-height: 1.15; text-align: center; text-wrap: balance; max-width: 22ch; margin: 0 auto 40px; }
      .more { text-align: center; margin: 36px 0 0; }
      .more a { display: inline-flex; align-items: center; gap: 6px; color: var(--color-brand); font-weight: 600; font-size: 15px; text-decoration: none; }
      .more a:hover { text-decoration: underline; }

      .pains { display: grid; grid-template-columns: repeat(3, 1fr); gap: 40px; }
      .pains h3, .steps h3 { font-size: 19px; margin: 0 0 8px; }
      .pains p, .steps p { margin: 0; line-height: 1.6; color: var(--color-text-muted); }

      .funnel { display: block; max-width: 900px; margin: 0 auto 48px; }
      .groups { display: grid; grid-template-columns: repeat(4, 1fr); gap: 36px; }
      .group h3 { font-size: 21px; margin: 0 0 18px; padding-bottom: 14px; border-bottom: 2px solid var(--color-brand); }
      .group ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; }
      .group li { display: flex; gap: 12px; font-size: 14.5px; line-height: 1.45; color: var(--color-text-muted); }
      .group li lucide-icon { flex: none; color: var(--color-brand); }
      .group strong { display: block; color: var(--color-text-main); }

      .steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 40px; }
      .n { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; margin-bottom: 14px; border-radius: 50%; background: var(--color-brand); color: var(--color-white); font: 700 17px var(--font-heading); }
      .who { margin: 64px 0 20px; text-align: center; font-size: 19px; }
      .chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
      .chips a { display: inline-flex; align-items: center; gap: 9px; padding: 12px 20px; border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: var(--color-white); color: var(--color-text-main); font-size: 14.5px; font-weight: 600; text-decoration: none; transition: border-color var(--transition-fast); }
      .chips a:hover { border-color: var(--color-brand); }
      .chips lucide-icon { color: var(--color-brand); }

      .faq-item { border-bottom: 1px solid var(--color-border); }
      summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 0; cursor: pointer; list-style: none; font: 600 16.5px var(--font-heading); }
      summary::-webkit-details-marker { display: none; }
      summary lucide-icon { flex: none; color: var(--color-brand); transition: transform var(--transition-fast); }
      .faq-item[open] summary lucide-icon { transform: rotate(180deg); }
      .faq-item p { margin: 0 0 22px; line-height: 1.7; color: var(--color-text-muted); }

      .guides { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
      .guide-card { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding: 24px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); text-decoration: none; transition: box-shadow var(--transition-fast); }
      .guide-card:hover { box-shadow: var(--shadow-lg); }
      .guide-card h3 { margin: 0; font-size: 17px; line-height: 1.4; }
      .guide-card lucide-icon { flex: none; color: var(--color-brand); }
      a:focus-visible, summary:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 3px; }

      .cta { padding: 80px 0; background: var(--color-brand); text-align: center; }
      .cta h2 { color: var(--color-white); font-size: clamp(28px, 4vw, 42px); line-height: 1.15; margin: 0 auto 28px; max-width: 18ch; text-wrap: balance; }
      .cta .actions { justify-content: center; }
      .cta-wa { background: var(--color-white); color: var(--color-brand); }
      .cta-ghost { background: transparent; color: var(--color-white); border: 1px solid rgba(255, 255, 255, 0.6); }

      .wa-float { position: fixed; right: 22px; bottom: 22px; z-index: 40; display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 50%; background: var(--color-whatsapp); color: var(--color-white); box-shadow: var(--shadow-lg); transition: transform var(--transition-smooth); }
      .wa-float:hover { transform: scale(1.08); }

      @media (max-width: 960px) {
        .hero-grid { grid-template-columns: 1fr; gap: 40px; }
        .hero-art { max-width: 480px; }
        .groups { grid-template-columns: repeat(2, 1fr); }
        .pains, .steps, .guides { grid-template-columns: 1fr; gap: 28px; }
        .guides { gap: 14px; }
      }
      @media (max-width: 640px) {
        .lp-wrap { padding: 0 16px; }
        .hero { padding: 40px 0 48px; }
        .band, .cta { padding: 56px 0; }
        .title { margin-bottom: 28px; }
        .hero-sub { font-size: 17px; }
        .funnel { display: none; }
        .groups { grid-template-columns: 1fr; }
        .actions .btn { width: 100%; box-sizing: border-box; }
      }
    `,
  ],
})
export class LandingComponent implements OnInit {
  private seo = inject(SeoService);

  readonly pains = PAINS;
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
  readonly ChevronDown = ChevronDown;
  readonly Eye = Eye;
  readonly MessageCircle = MessageCircle;
  readonly ShieldCheck = ShieldCheck;

  readonly waDemo = this.wa('Hola, quiero ver una demo de Maya CRM para mi equipo.');
  readonly waStart = this.wa('Hola, quiero empezar a usar Maya CRM. ¿Cómo arrancamos?');

  private wa(text: string): string {
    return `https://wa.me/${environment.whatsappNumber}?text=${encodeURIComponent(text)}`;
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
        audienceType: 'Equipos de ventas y marketing',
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
        logo: `${siteUrl}/logo.png?v=2`,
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
      logo: `${siteUrl}/logo.png?v=2`,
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
