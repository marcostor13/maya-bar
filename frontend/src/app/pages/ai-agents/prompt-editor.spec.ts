import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '../../shared/confirm';
import { PromptEditorComponent } from './prompt-editor';

const TEXT = '# Quién es\n\nEres Ana.\n\n# Precios\n\n- Un mes: S/ 250\n{{SEND_FILE:afiche}} {{SEND_FILE:viejo}}\n\n# Horarios\n\nLunes\n\n# Límites\n\nNo inventes.';

describe('PromptEditorComponent', () => {
  let f: ComponentFixture<PromptEditorComponent>;
  const confirm = { confirm: vi.fn() };
  const el = () => f.nativeElement as HTMLElement;
  const toggles = () => [...el().querySelectorAll<HTMLButtonElement>('.toggle')];
  const titles = () => [...el().querySelectorAll('.t-title')].map(t => t.textContent);
  const button = (text: string) =>
    [...el().querySelectorAll('button')].find(b => b.textContent!.includes(text) || b.getAttribute('aria-label')?.includes(text)) as HTMLButtonElement;
  const type = (sel: string, value: string) => {
    const field = el().querySelector<HTMLInputElement>(sel)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    f.detectChanges();
  };
  const settle = async () => { await new Promise(r => setTimeout(r)); f.detectChanges(); };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ imports: [PromptEditorComponent], providers: [{ provide: ConfirmService, useValue: confirm }] });
    f = TestBed.createComponent(PromptEditorComponent);
    f.componentRef.setInput('value', TEXT);
    f.componentRef.setInput('files', [{ alias: 'afiche', name: 'Afiche de verano' }]);
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
  });
  afterEach(() => el().remove());

  it('abrir y cerrar secciones no cambia el texto; editar una solo cambia esa', () => {
    expect(titles()).toEqual(['Quién es', 'Precios', 'Horarios', 'Límites']);
    toggles()[2].click();
    f.detectChanges();
    expect(toggles()[2].getAttribute('aria-expanded')).toBe('true');
    expect(f.componentInstance.value()).toBe(TEXT);
    type('.body textarea', 'Lunes y martes');
    expect(f.componentInstance.value()).toBe(TEXT.replace('Lunes', 'Lunes y martes'));
    // Sigue abierta: escribir no reinicia el editor.
    expect(toggles()[2].getAttribute('aria-expanded')).toBe('true');
  });

  it('busca en título y texto', () => {
    type('input[type=search]', 'limites');
    expect(titles()).toEqual(['Límites']);
    type('input[type=search]', '250');
    expect(titles()).toEqual(['Precios']);
  });

  it('editar durante una búsqueda no hace desaparecer la sección', () => {
    type('input[type=search]', '250');
    toggles()[0].click();
    f.detectChanges();
    const ta = el().querySelector<HTMLTextAreaElement>('.body textarea')!;
    ta.focus();
    type('.body textarea', ta.value.replace('250', '26'));
    expect(titles()).toEqual(['Precios']);
    expect(document.activeElement).toBe(ta);
    expect(f.componentInstance.value()).toContain('S/ 26\n');
  });

  it('renombrar cambia solo ese título', () => {
    toggles()[2].click();
    f.detectChanges();
    type('.body input', 'Turnos');
    expect(f.componentInstance.value()).toBe(TEXT.replace('# Horarios', '# Turnos'));
  });

  it('mover conserva el foco y lo anuncia; en el borde no hace nada', async () => {
    toggles()[1].click();
    f.detectChanges();
    button('Subir la sección Precios').click();
    f.detectChanges();
    await settle();
    expect(titles()).toEqual(['Precios', 'Quién es', 'Horarios', 'Límites']);
    expect(f.componentInstance.announcement()).toContain('1 de 4');
    const up = button('Subir la sección Precios');
    expect(document.activeElement).toBe(up);
    expect(up.getAttribute('aria-disabled')).toBe('true');
    up.click();
    f.detectChanges();
    expect(titles()[0]).toBe('Precios');
  });

  it('añadir lleva a escribir la sección nueva y eliminar pide confirmación', async () => {
    type('#pe-new', 'Medios de pago');
    button('Añadir').click();
    f.detectChanges();
    await settle();
    expect(titles().at(-1)).toBe('Medios de pago');
    expect(document.activeElement?.tagName).toBe('TEXTAREA');
    expect(f.componentInstance.value()).toContain('\n# Medios de pago');

    confirm.confirm.mockResolvedValueOnce(false);
    button('Eliminar la sección Medios').click();
    await settle();
    expect(titles()).toHaveLength(5);
    confirm.confirm.mockResolvedValueOnce(true);
    button('Eliminar la sección Medios').click();
    await settle();
    expect(titles()).toHaveLength(4);
    await settle();
    expect((document.activeElement as HTMLElement).id).toBe(toggles()[3].id);

    // Con una búsqueda activa el foco va a algo que sigue a la vista.
    type('input[type=search]', 'precios');
    toggles()[0].click();
    f.detectChanges();
    confirm.confirm.mockResolvedValueOnce(true);
    button('Eliminar la sección Precios').click();
    await settle();
    await settle();
    expect((document.activeElement as HTMLElement).id).toBe('pe-new');
  });

  it('inserta el archivo donde está el cursor y muestra su nombre', () => {
    toggles()[2].click();
    f.detectChanges();
    const ta = el().querySelector<HTMLTextAreaElement>('.body textarea')!;
    ta.setSelectionRange(0, 0);
    const select = el().querySelector<HTMLSelectElement>('.insert')!;
    select.value = 'afiche';
    select.dispatchEvent(new Event('change'));
    f.detectChanges();
    expect(f.componentInstance.value()).toContain('{{SEND_FILE:afiche}}Lunes');
    expect(el().querySelector('.files')!.textContent).toContain('Afiche de verano');
  });

  it('avisa de los archivos que no existen solo cuando ya se cargaron', () => {
    expect(el().querySelector('.warn')).toBeNull();
    f.componentRef.setInput('filesReady', true);
    f.detectChanges();
    expect(el().querySelector('.warn strong')!.textContent).toBe('viejo');
  });

  it('lo escrito en texto completo aparece en las secciones', () => {
    button('Texto completo').click();
    f.detectChanges();
    type('#pe-full', '# Uno\na\n# Dos\nb');
    button('Por secciones').click();
    f.detectChanges();
    expect(titles()).toEqual(['Uno', 'Dos']);
    expect(f.componentInstance.value()).toBe('# Uno\na\n# Dos\nb');
  });
});
