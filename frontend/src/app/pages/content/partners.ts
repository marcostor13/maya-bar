import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, ArrowRight } from 'lucide-angular';
import { SeoService } from '../../shared/seo';
import { environment } from '../../../environments/environment';
import { ContentShellComponent } from './content-shell';

export const PARTNERS_PATH = 'partners';
export const PARTNERS_WA_TEXT = 'Hola, tengo una agencia y quiero ser partner de Maya CRM';

export const PARTNER_STEPS = [
  { title: 'Escríbenos', text: 'Cuéntanos por WhatsApp qué hace tu agencia y con qué tipo de negocios trabajas.' },
  { title: 'Presenta Maya CRM', text: 'Nos pones en contacto con tu cliente y hacemos la demo y la implementación.' },
  { title: 'Cobra tu comisión', text: 'Cuando tu cliente paga, registramos la venta a tu nombre y te liquidamos la comisión.' },
];

export const PARTNER_FAQS = [
  { q: '¿Cuánto gano por cada cliente?', a: 'El 20 % de la implementación y el 20 % de las mensualidades que pague durante sus primeros 12 meses.' },
  { q: '¿Cómo se paga la comisión?', a: 'La liquidamos de forma directa con tu agencia. Acordamos contigo la forma y la fecha de pago antes de empezar.' },
  { q: '¿Quién implementa y da soporte?', a: 'El equipo de Maya CRM hace la implementación. Tu agencia sigue a cargo de la estrategia y los anuncios de su cliente.' },
  { q: '¿Qué tipo de agencia encaja?', a: 'Agencias de marketing, diseñadores y consultores con clientes que reciben contactos por WhatsApp, Instagram o Messenger.' },
];

/** Página pública para agencias (HU132). */
@Component({
  selector: 'app-partners',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ContentShellComponent],
  template: `
    <app-content-shell>
      <article>
        <h1>Programa de partners para agencias</h1>
        <p class="answer">Recomienda Maya CRM a los clientes de tu agencia y gana el <strong>20 % de la implementación</strong> y el <strong>20 % de las mensualidades durante 12 meses</strong> por cada cliente que contrate.</p>
        <p><a class="btn btn-primary btn-lg" [href]="waUrl" target="_blank" rel="noopener">Quiero ser partner <lucide-icon [img]="ArrowRight" [size]="18" /></a></p>

        <section class="block">
          <h2>Por qué le sirve a tu agencia</h2>
          <ul>
            <li>Los contactos que traen tus anuncios se atienden y se siguen en un solo lugar.</li>
            <li>Tu cliente ve qué conversaciones terminan en venta y valora mejor tu trabajo.</li>
            <li>Sumas un ingreso recurrente sin encargarte de la implementación.</li>
          </ul>
        </section>

        <section class="block">
          <h2>Cómo funciona</h2>
          <ol class="steps">
            @for (s of steps; track s.title) {
              <li class="card step"><h3>{{ s.title }}</h3><p>{{ s.text }}</p></li>
            }
          </ol>
        </section>

        <section class="block">
          <h2>Preguntas frecuentes</h2>
          @for (f of faqs; track f.q) {
            <details class="faq"><summary>{{ f.q }}</summary><p>{{ f.a }}</p></details>
          }
        </section>
      </article>

      <section class="card cta">
        <h2>Conversemos</h2>
        <p>Mira primero el producto por dentro o escríbenos directamente.</p>
        <div class="cta-actions">
          <a class="btn btn-primary btn-lg" [href]="waUrl" target="_blank" rel="noopener">Escribir por WhatsApp</a>
          <a class="btn btn-secondary btn-lg" routerLink="/demo">Explora la demo sin registrarte</a>
        </div>
      </section>
    </app-content-shell>
  `,
  styles: [
    `
      h1 { font-family: var(--font-heading); font-size: clamp(34px, 5.4vw, 60px); font-weight: 800; letter-spacing: -0.03em; line-height: 1; color: var(--color-ink); margin: 0 0 16px; text-wrap: balance; }
      h2 { font-family: var(--font-heading); font-size: 24px; color: var(--color-text-main); margin: 0 0 14px; }
      h3 { font-family: var(--font-heading); font-size: 17px; color: var(--color-text-main); margin: 0 0 6px; }
      p, li { color: var(--color-text-main); line-height: 1.7; font-size: 16px; }
      .answer { font-size: 18px; background: var(--color-white); border-left: 4px solid var(--color-brand); border-radius: var(--radius-md, 12px); padding: 20px 24px; margin: 0 0 24px; box-shadow: var(--shadow-sm); }
      .block { margin: 36px 0; }
      .steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
      .step { padding: 24px; }
      .step p, .faq p { margin: 0; }
      .faq summary { cursor: pointer; font: 600 16px var(--font-heading); color: var(--color-text-main); }
      .faq[open] summary { margin-bottom: 8px; }
      .faq { padding: 16px 0; border-bottom: 1px solid var(--color-border); }
      .faq:last-child { border-bottom: none; }
      .cta { padding: 28px; margin: 8px 0 40px; text-align: center; }
      .cta-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 16px; }
      @media (max-width: 640px) {
        .answer { font-size: 16px; padding: 16px 18px; }
        h2 { font-size: 20px; }
        .cta { padding: 20px 16px; }
        .btn-lg { width: 100%; justify-content: center; }
      }
    `,
  ],
})
export class PartnersComponent {
  readonly ArrowRight = ArrowRight;
  readonly steps = PARTNER_STEPS;
  readonly faqs = PARTNER_FAQS;
  readonly waUrl = `https://wa.me/${environment.whatsappNumber}?text=${encodeURIComponent(PARTNERS_WA_TEXT)}`;

  constructor() {
    const seo = inject(SeoService);
    seo.apply({
      title: 'Programa de partners para agencias | Maya CRM',
      description: 'Recomienda Maya CRM a los clientes de tu agencia: 20 % de la implementación y 20 % de las mensualidades durante 12 meses.',
      path: `/${PARTNERS_PATH}`,
      image: '/og-image.png',
      siteUrl: environment.siteUrl,
    });
    seo.setJsonLd('faq', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: PARTNER_FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }
}
