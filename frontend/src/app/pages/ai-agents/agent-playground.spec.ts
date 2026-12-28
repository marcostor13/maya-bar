import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AgentPlaygroundComponent } from './agent-playground';

describe('AgentPlaygroundComponent (HU145 C4)', () => {
  function setup() {
    TestBed.configureTestingModule({ imports: [AgentPlaygroundComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(AgentPlaygroundComponent);
    fixture.componentRef.setInput('agentId', 'a1');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const say = (text: string) => {
      const box = el.querySelector('textarea')!;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      fixture.detectChanges();
    };
    return { fixture, el, say, http: TestBed.inject(HttpTestingController) };
  }

  it('Enter envía con el historial y pinta respuesta, archivos y silencios', () => {
    const { fixture, el, say, http } = setup();
    say('hola');
    http.expectOne(r => r.url.endsWith('/ai-agents/a1/test')).flush({ reply: '¡Hola!', files: ['carta'], silent: null });
    fixture.detectChanges();
    expect(el.textContent).toContain('¡Hola!');
    expect(el.textContent).toContain('carta');
    say('gracias');
    const req = http.expectOne(r => r.url.endsWith('/ai-agents/a1/test'));
    expect(req.request.body.messages).toEqual([
      { role: 'user', content: 'hola' }, { role: 'assistant', content: '¡Hola!' }, { role: 'user', content: 'gracias' },
    ]);
    req.flush({ reply: '', files: [], silent: { reason: 'solo agradece' } });
    fixture.detectChanges();
    expect(el.textContent).toContain('solo agradece');
  });

  it('un error se ve, pero no se manda después como respuesta del agente', () => {
    const { fixture, el, say, http } = setup();
    say('hola');
    http.expectOne(() => true).flush({ message: 'Falta la clave de IA' }, { status: 400, statusText: 'Bad' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Falta la clave de IA');
    say('otra vez');
    expect(http.expectOne(() => true).request.body.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'user']);
  });

  it('avisa de cambios sin guardar y vacía el chat al cambiar de agente', () => {
    const { fixture, el, say, http } = setup();
    const save = vi.fn();
    fixture.componentInstance.saveRequested.subscribe(save);
    fixture.componentRef.setInput('stale', true);
    say('hola');
    el.querySelector<HTMLButtonElement>('.stale button')!.click();
    expect(save).toHaveBeenCalledTimes(1);
    const late = http.expectOne(() => true);
    fixture.componentRef.setInput('agentId', 'a2');
    fixture.detectChanges();
    late.flush({ reply: 'del otro', files: [] });
    fixture.detectChanges();
    expect(el.querySelectorAll('.bubble')).toHaveLength(0);
  });
});
