import { Component, Directive, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Eye, EyeOff, LucideAngularModule, Radar, Save, Sparkles, type LucideIconData } from 'lucide-angular';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { TenantSettings } from '../../shared/models/accounts.model';
import { snapshotOf } from '../../shared/form-page';
import { ToastService } from '../../shared/toast';
import type { UnsavedAware } from './settings-sections';

type KeyName = keyof TenantSettings;

interface KeyField {
  key: KeyName;
  label: string;
  placeholder: string;
  hint: string;
}

/** Tarjeta con varias claves: se escriben ocultas y se guardan juntas. */
@Component({
  selector: 'app-keys-card',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  template: `
    <form class="section-card" (ngSubmit)="save.emit()">
      <div class="section-header">
        <div class="section-icon" aria-hidden="true"><lucide-icon [img]="icon()" [size]="22"></lucide-icon></div>
        <div>
          <h2 class="section-title">{{ title() }}</h2>
          <p class="section-desc">{{ desc() }}</p>
        </div>
      </div>
      <div class="fields">
        @for (f of fields(); track f.key) {
          <div class="field">
            <label [for]="'key-' + f.key">{{ f.label }}</label>
            <div class="input-wrap">
              <input class="input" [id]="'key-' + f.key" [name]="f.key" [type]="shown()[f.key] ? 'text' : 'password'" autocomplete="off"
                [(ngModel)]="keys()[f.key]" [placeholder]="f.placeholder" [attr.aria-describedby]="'key-' + f.key + '-hint'" />
              <button type="button" class="eye-btn" (click)="toggle(f.key)" [attr.aria-pressed]="!!shown()[f.key]" [attr.aria-label]="'Mostrar ' + f.label">
                <lucide-icon [img]="shown()[f.key] ? EyeOff : Eye" [size]="16"></lucide-icon>
              </button>
            </div>
            <span class="field-hint" [id]="'key-' + f.key + '-hint'">{{ f.hint }}</span>
          </div>
        }
      </div>
      <div class="section-footer">
        <button type="submit" class="btn btn-primary" [disabled]="saving()">
          <lucide-icon [img]="Save" [size]="16"></lucide-icon> {{ saving() ? 'Guardando…' : 'Guardar claves' }}
        </button>
      </div>
    </form>
  `,
  styles: [`
    .section-card { background: var(--color-white); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 28px 32px; }
    .section-header { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; }
    .section-icon { width: 44px; height: 44px; border-radius: var(--radius-lg); background: var(--color-brand-light); color: var(--color-brand); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .section-title { font-size: 17px; font-weight: 700; margin: 0 0 2px; }
    .section-desc { font-size: 13px; color: var(--color-text-subtle); margin: 0; }
    .fields { display: flex; flex-direction: column; gap: 20px; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    label { font-size: 13px; font-weight: 600; }
    .field-hint { font-size: 12.5px; color: var(--color-text-subtle); line-height: 1.5; }
    .input-wrap { position: relative; display: flex; }
    .input-wrap .input { padding-right: 52px; flex: 1; }
    .eye-btn { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 40px; height: 40px; border: 0; border-radius: 50%; background: none;
      cursor: pointer; color: var(--color-text-muted); display: flex; align-items: center; justify-content: center; }
    .eye-btn:hover { color: var(--color-text-main); }
    .section-footer { display: flex; justify-content: flex-end; margin-top: 28px; padding-top: 20px; border-top: 1px solid var(--color-border); }
    @media (max-width: 768px) { .section-card { padding: 20px; } .section-footer .btn { flex: 1; } }
  `],
})
export class KeysCardComponent {
  title = input.required<string>();
  desc = input('');
  icon = input.required<LucideIconData>();
  fields = input.required<KeyField[]>();
  keys = input.required<TenantSettings>();
  saving = input(false);
  save = output<void>();

  shown = signal<Partial<Record<KeyName, boolean>>>({});
  toggle(k: KeyName) { this.shown.update(m => ({ ...m, [k]: !m[k] })); }

  readonly Save = Save;
  readonly Eye = Eye;
  readonly EyeOff = EyeOff;
}

@Directive()
abstract class KeysSection implements OnInit, UnsavedAware {
  private api = inject(AccountsApiService);
  private toast = inject(ToastService);

  abstract readonly fields: KeyField[];
  private values = signal<TenantSettings>({});
  keys = computed(() => this.values());
  saving = signal(false);
  private saved = snapshotOf({});

  ngOnInit() {
    this.set({});
    this.api.getSettings().subscribe({
      next: cfg => this.set(cfg ?? {}),
      error: () => this.toast.error('No se pudieron cargar las claves guardadas'),
    });
  }

  private set(cfg: TenantSettings) {
    const own = Object.fromEntries(this.fields.map(f => [f.key, cfg[f.key] ?? ''])) as TenantSettings;
    this.values.set(own);
    this.saved = snapshotOf(own);
  }

  hasUnsavedChanges() { return snapshotOf(this.values()) !== this.saved; }

  save() {
    const body = { ...this.values() };
    this.saving.set(true);
    this.api.updateSettings(body).subscribe({
      next: () => { this.toast.success('Claves guardadas'); this.saved = snapshotOf(body); this.saving.set(false); },
      error: (err: { error?: { message?: string } }) => { this.toast.error(err.error?.message || 'Error al guardar'); this.saving.set(false); },
    });
  }
}

@Component({
  selector: 'app-ai-keys-settings',
  standalone: true,
  imports: [KeysCardComponent],
  template: `<app-keys-card title="Inteligencia artificial" desc="Claves de tus proveedores de IA. El proveedor se elige en cada agente."
    [icon]="icon" [fields]="fields" [keys]="keys()" [saving]="saving()" (save)="save()" />`,
})
export class AiKeysSettingsComponent extends KeysSection {
  readonly icon = Sparkles;
  readonly fields: KeyField[] = [
    { key: 'claudeApiKey', label: 'Clave de Claude (Anthropic)', placeholder: 'sk-ant-...', hint: 'console.anthropic.com' },
    { key: 'openaiApiKey', label: 'Clave de OpenAI', placeholder: 'sk-...', hint: 'platform.openai.com/api-keys' },
    { key: 'geminiApiKey', label: 'Clave de Gemini (Google)', placeholder: 'AIza...', hint: 'aistudio.google.com/apikey' },
    { key: 'deepseekApiKey', label: 'Clave de DeepSeek', placeholder: 'sk-...', hint: 'platform.deepseek.com' },
  ];
}

@Component({
  selector: 'app-prospecting-keys-settings',
  standalone: true,
  imports: [KeysCardComponent],
  template: `<app-keys-card title="Fuentes de prospección" desc="Para encontrar e investigar empresas. Todas son opcionales: con más fuentes, más completa la investigación."
    [icon]="icon" [fields]="fields" [keys]="keys()" [saving]="saving()" (save)="save()" />`,
})
export class ProspectingKeysSettingsComponent extends KeysSection {
  readonly icon = Radar;
  readonly fields: KeyField[] = [
    { key: 'googlePlacesApiKey', label: 'Google Places', placeholder: 'AIza...', hint: 'Busca empresas en Google Maps con reseñas, teléfono y web. console.cloud.google.com → Places API (New)' },
    { key: 'pageSpeedApiKey', label: 'PageSpeed Insights', placeholder: 'AIza...', hint: 'Mide velocidad, SEO y accesibilidad de la web. Si la dejas vacía se usa la de Google Places.' },
    { key: 'serperApiKey', label: 'Serper (búsqueda en Google)', placeholder: '...', hint: 'Encuentra webs, redes sociales, noticias y personas en LinkedIn. serper.dev' },
    { key: 'hunterApiKey', label: 'Hunter.io', placeholder: '...', hint: 'Encuentra correos y cargos de las personas de la empresa. hunter.io/api-keys' },
  ];
}
