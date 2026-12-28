import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, FilePlus2, Plus, Trash2 } from 'lucide-angular';
import { ToastService } from '../../shared/toast';
import { ConfirmService } from '../../shared/confirm';
import { FormPageComponent, snapshotOf } from '../../shared/form-page';
import { environment } from '../../../environments/environment';

export interface GuideSection { h2: string; paragraphs: string[]; items: string[]; steps: string[] }
export interface GuidePage {
  title: string; description: string; h1: string; answer: string;
  sections: GuideSection[]; faqs: { q: string; a: string }[]; related: string[];
}
export interface SeoDraft {
  _id: string;
  slug: string;
  status: 'draft' | 'published' | 'rejected';
  keyword?: string;
  reason?: string;
  page: GuidePage;
  publishedAt?: string;
  createdAt: string;
}

/** Sección editable: párrafos separados por línea en blanco; listas, una por línea. */
interface SectionForm { h2: string; paragraphs: string; items: string; steps: string }
interface DraftForm {
  _id: string;
  status: SeoDraft['status'];
  slug: string;
  title: string; description: string; h1: string; answer: string;
  sections: SectionForm[];
  faqs: { q: string; a: string }[];
  related: string;
}

const STATUS = {
  draft: { label: 'Borrador', badge: 'badge-warning' },
  published: { label: 'Publicada', badge: 'badge-success' },
  rejected: { label: 'Descartada', badge: 'badge-neutral' },
} as const;

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

export function toForm(d: SeoDraft): DraftForm {
  return {
    _id: d._id,
    status: d.status,
    slug: d.slug.replace(/^guias\//, ''),
    title: d.page.title,
    description: d.page.description,
    h1: d.page.h1,
    answer: d.page.answer,
    sections: d.page.sections.map((s) => ({
      h2: s.h2, paragraphs: s.paragraphs.join('\n\n'), items: s.items.join('\n'), steps: s.steps.join('\n'),
    })),
    faqs: d.page.faqs.map((f) => ({ ...f })),
    related: d.page.related.join('\n'),
  };
}

export function toPage(f: DraftForm): GuidePage {
  return {
    title: f.title, description: f.description, h1: f.h1, answer: f.answer,
    sections: f.sections.map((s) => ({
      h2: s.h2,
      paragraphs: s.paragraphs.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean),
      items: lines(s.items),
      steps: lines(s.steps),
    })),
    faqs: f.faqs.filter((x) => x.q.trim() && x.a.trim()),
    related: lines(f.related).map((r) => r.replace(/^\/+/, '')),
  };
}

/** Guías semanales redactadas por IA: revisar, editar y publicar (HU104). */
@Component({
  selector: 'app-seo-drafts',
  standalone: true,
  imports: [DatePipe, FormsModule, LucideAngularModule, FormPageComponent],
  template: `
    @if (!form()) {
      <div class="bar">
        <p class="muted">
          Cada lunes a las 8:00 la IA redacta una guía nueva con los datos reales de Maya y las búsquedas de Search Console.
          Nada se publica sin tu aprobación; al publicar sale en el sitio, en el sitemap y se avisa a IndexNow, sin deploy.
        </p>
        <button type="button" class="btn btn-secondary" (click)="generate()" [disabled]="generating()" data-test="generate">
          <lucide-icon [img]="FilePlus2" [size]="16" /> {{ generating() ? 'Redactando… (1–2 min)' : 'Redactar una ahora' }}
        </button>
      </div>
      <div class="card table-wrap">
        <table data-test="drafts">
          <thead><tr><th>Guía</th><th>Estado</th><th>Creada</th><th></th></tr></thead>
          <tbody>
            @for (d of drafts(); track d._id) {
              <tr>
                <td>
                  <strong>{{ d.page.title }}</strong>
                  <p class="muted small">/{{ d.slug }}@if (d.keyword) { · {{ d.keyword }} }</p>
                </td>
                <td><span class="badge" [class]="'badge ' + status[d.status].badge">{{ status[d.status].label }}</span></td>
                <td>{{ d.createdAt | date: 'dd/MM/yyyy' }}</td>
                <td class="actions">
                  @if (d.status === 'published') {
                    <a class="btn btn-ghost btn-sm" [href]="site + '/' + d.slug" target="_blank" rel="noopener">Ver</a>
                  }
                  @if (d.status === 'rejected') {
                    <button type="button" class="btn btn-ghost btn-sm" (click)="restore(d)">Recuperar</button>
                  } @else {
                    <button type="button" class="btn btn-secondary btn-sm" (click)="open(d)" data-test="edit">Revisar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="muted">Todavía no hay guías. La primera llega el lunes, o pulsa «Redactar una ahora».</td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    @if (form(); as f) {
      <app-form-page [title]="f.status === 'published' ? 'Guía publicada' : 'Revisar guía'" [subtitle]="reasonOf(f._id)"
        backLabel="Guías" [urlKey]="'guia-' + f._id" [dirty]="isDirty()" (closed)="form.set(null)">
        <ng-container formActions>
          <button type="button" class="btn btn-ghost" (click)="reject()" data-test="reject">
            {{ f.status === 'published' ? 'Despublicar' : 'Descartar' }}
          </button>
          <button type="button" class="btn btn-secondary" [disabled]="saving()" (click)="save()" data-test="save">Guardar</button>
          <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="publish()" data-test="publish">
            {{ f.status === 'published' ? 'Guardar y actualizar' : 'Publicar' }}
          </button>
        </ng-container>

        <div class="card block grid">
          @if (pendingChecks(); as n) {
            <p class="warn" data-test="verify">Quedan {{ n }} dato(s) marcados con [VERIFICAR]: confírmalos o quítalos antes de publicar.</p>
          }
          <div class="field">
            <label class="label" for="g-slug">Ruta</label>
            <div class="slug"><span class="muted">mayacrm.site/guias/</span>
              <input id="g-slug" class="input" [(ngModel)]="f.slug" [disabled]="f.status === 'published'" /></div>
          </div>
          <div class="field">
            <label class="label" for="g-title">Título (Google) <span class="muted">{{ f.title.length }}/70</span></label>
            <input id="g-title" class="input" [(ngModel)]="f.title" />
          </div>
          <div class="field">
            <label class="label" for="g-desc">Descripción <span class="muted">{{ f.description.length }} (50–170)</span></label>
            <textarea id="g-desc" class="textarea" rows="2" [(ngModel)]="f.description"></textarea>
          </div>
          <div class="field">
            <label class="label" for="g-h1">Encabezado (H1)</label>
            <input id="g-h1" class="input" [(ngModel)]="f.h1" />
          </div>
          <div class="field">
            <label class="label" for="g-answer">Respuesta corta</label>
            <textarea id="g-answer" class="textarea" rows="3" [(ngModel)]="f.answer"></textarea>
          </div>
        </div>

        @for (s of f.sections; track $index; let i = $index) {
          <div class="card block grid">
            <div class="row">
              <input class="input h2" [(ngModel)]="s.h2" [attr.aria-label]="'Título de la sección ' + (i + 1)" />
              <button type="button" class="btn btn-ghost btn-icon" (click)="f.sections.splice(i, 1)" aria-label="Quitar sección">
                <lucide-icon [img]="Trash2" [size]="16" />
              </button>
            </div>
            <textarea class="textarea" rows="5" [(ngModel)]="s.paragraphs" placeholder="Párrafos (separados por una línea en blanco)"
                      [attr.aria-label]="'Párrafos de la sección ' + (i + 1)"></textarea>
            <div class="grid-2">
              <textarea class="textarea" rows="3" [(ngModel)]="s.items" placeholder="Viñetas (una por línea)" aria-label="Viñetas"></textarea>
              <textarea class="textarea" rows="3" [(ngModel)]="s.steps" placeholder="Pasos numerados (uno por línea)" aria-label="Pasos"></textarea>
            </div>
          </div>
        }
        <button type="button" class="btn btn-ghost btn-sm add" (click)="f.sections.push({ h2: '', paragraphs: '', items: '', steps: '' })">
          <lucide-icon [img]="Plus" [size]="14" /> Agregar sección
        </button>

        <div class="card block grid">
          <h3>Preguntas frecuentes</h3>
          @for (q of f.faqs; track $index; let i = $index) {
            <div class="faq">
              <input class="input" [(ngModel)]="q.q" placeholder="Pregunta" aria-label="Pregunta" />
              <textarea class="textarea" rows="2" [(ngModel)]="q.a" placeholder="Respuesta" aria-label="Respuesta"></textarea>
              <button type="button" class="btn btn-ghost btn-icon" (click)="f.faqs.splice(i, 1)" aria-label="Quitar pregunta">
                <lucide-icon [img]="Trash2" [size]="16" />
              </button>
            </div>
          }
          <button type="button" class="btn btn-ghost btn-sm add" (click)="f.faqs.push({ q: '', a: '' })">
            <lucide-icon [img]="Plus" [size]="14" /> Agregar pregunta
          </button>
          <div class="field">
            <label class="label" for="g-rel">Páginas relacionadas (una ruta por línea)</label>
            <textarea id="g-rel" class="textarea" rows="3" [(ngModel)]="f.related"></textarea>
          </div>
        </div>
      </app-form-page>
    }
  `,
  styles: [`
    .bar { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; flex-wrap: wrap; }
    .bar p { max-width: 720px; }
    .muted { color: var(--color-text-muted); margin: 0; }
    .small { font-size: 12px; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 12px 16px; border-bottom: 1px solid var(--color-border); vertical-align: top; }
    .actions { display: flex; gap: 8px; justify-content: flex-end; }
    .block { padding: 24px; margin-bottom: 16px; }
    .grid { display: grid; gap: 16px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .field { display: grid; gap: 6px; }
    .label { display: flex; justify-content: space-between; font-weight: 600; font-size: 14px; }
    .slug { display: flex; align-items: center; gap: 8px; }
    .row { display: flex; gap: 8px; align-items: center; }
    .h2 { font-weight: 600; flex: 1; }
    .faq { display: grid; grid-template-columns: 1fr 2fr auto; gap: 8px; align-items: start; }
    .add { justify-self: start; margin-bottom: 16px; }
    .warn { color: var(--color-warning-text); margin: 0; font-weight: 500; }
    h3 { margin: 0; font-size: 16px; font-family: var(--font-heading); }
    @media (max-width: 640px) { .grid-2, .faq { grid-template-columns: 1fr; } }
  `],
})
export class SeoDraftsComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private api = `${environment.apiUrl}/admin/seo/drafts`;

  readonly FilePlus2 = FilePlus2;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly status = STATUS;
  readonly site = environment.siteUrl.replace(/\/$/, '');

  drafts = signal<SeoDraft[]>([]);
  form = signal<DraftForm | null>(null);
  generating = signal(false);
  saving = signal(false);
  private initial = '';

  /** Sin signal por campo: el formulario muta en sitio y se compara al pedirlo. */
  isDirty = () => !!this.form() && snapshotOf(this.form()) !== this.initial;
  pendingChecks = () => (JSON.stringify(this.form() ?? '').match(/\[VERIFICAR\]/g) ?? []).length;

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.http.get<SeoDraft[]>(this.api).subscribe({
      next: (d) => this.drafts.set(d),
      error: (err) => this.toast.error(err.error?.message || 'No se pudieron cargar las guías'),
    });
  }

  reasonOf(id: string) {
    return this.drafts().find((d) => d._id === id)?.reason ?? '';
  }

  open(d: SeoDraft) {
    const f = toForm(d);
    this.initial = snapshotOf(f);
    this.form.set(f);
  }

  generate() {
    this.generating.set(true);
    this.http.post<SeoDraft>(this.api, {}).subscribe({
      next: (d) => {
        this.generating.set(false);
        this.drafts.update((l) => [d, ...l]);
        this.toast.success('Guía redactada: revísala antes de publicar');
      },
      error: (err) => { this.generating.set(false); this.toast.error(err.error?.message || 'No se pudo redactar la guía'); },
    });
  }

  private put(f: DraftForm, then?: (d: SeoDraft) => void) {
    const body = { ...(f.status === 'published' ? {} : { slug: f.slug }), page: toPage(f) };
    this.saving.set(true);
    this.http.patch<SeoDraft>(`${this.api}/${f._id}`, body).subscribe({
      next: (d) => {
        this.replace(d);
        if (then) then(d);
        else {
          this.saving.set(false);
          const next = toForm(d);
          this.initial = snapshotOf(next);
          this.form.set(next);
          this.toast.success('Cambios guardados');
        }
      },
      error: (err) => { this.saving.set(false); this.toast.error(err.error?.message || 'No se pudo guardar'); },
    });
  }

  save() {
    const f = this.form();
    if (f) this.put(f);
  }

  async publish() {
    const f = this.form();
    if (!f) return;
    if (f.status !== 'published') {
      const ok = await this.confirm.confirm({
        title: 'Publicar la guía',
        message: `Saldrá en mayacrm.site/guias/${f.slug}, en el sitemap y se avisará a los buscadores. ¿La revisaste completa?`,
        confirmText: 'Publicar',
      });
      if (!ok) return;
    }
    this.put(f, (d) =>
      this.http.post<SeoDraft>(`${this.api}/${d._id}/publish`, {}).subscribe({
        next: (p) => {
          this.saving.set(false);
          this.replace(p);
          this.initial = '';
          this.form.set(null);
          this.toast.success(f.status === 'published' ? 'Guía actualizada' : 'Guía publicada');
        },
        error: (err) => { this.saving.set(false); this.toast.error(err.error?.message || 'No se pudo publicar'); },
      }),
    );
  }

  async reject() {
    const f = this.form();
    if (!f) return;
    const ok = await this.confirm.confirm({
      title: f.status === 'published' ? 'Despublicar la guía' : 'Descartar la guía',
      message: f.status === 'published'
        ? 'Deja de verse en el sitio y sale del sitemap en unos minutos. Puedes recuperarla después desde la lista.'
        : 'No se publicará. Puedes recuperarla después desde la lista.',
      confirmText: f.status === 'published' ? 'Despublicar' : 'Descartar', danger: true,
    });
    if (!ok) return;
    this.http.post<SeoDraft>(`${this.api}/${f._id}/reject`, {}).subscribe({
      next: (d) => { this.replace(d); this.initial = ''; this.form.set(null); this.toast.success('Guía descartada'); },
      error: (err) => this.toast.error(err.error?.message || 'No se pudo descartar'),
    });
  }

  restore(d: SeoDraft) {
    this.http.post<SeoDraft>(`${this.api}/${d._id}/restore`, {}).subscribe({
      next: (r) => { this.replace(r); this.toast.success('Guía recuperada como borrador'); },
      error: (err) => this.toast.error(err.error?.message || 'No se pudo recuperar'),
    });
  }

  private replace(d: SeoDraft) {
    this.drafts.update((l) => l.map((x) => (x._id === d._id ? d : x)));
  }
}
