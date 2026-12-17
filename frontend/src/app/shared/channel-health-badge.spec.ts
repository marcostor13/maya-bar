import { TestBed } from '@angular/core/testing';
import { ChannelHealthBadgeComponent } from './channel-health-badge';

describe('ChannelHealthBadgeComponent (HU116)', () => {
  const render = (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(ChannelHealthBadgeComponent);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    const el = fixture.nativeElement.querySelector('.badge') as HTMLElement;
    return { text: el.textContent?.trim(), cls: el.className, title: el.getAttribute('title') };
  };
  const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

  it('C8: muestra el estado sin pulsar nada', () => {
    expect(render({ health: 'ok', hasToken: true, tokenExpiresAt: inDays(40) })).toMatchObject({
      text: 'Funcionando',
      cls: expect.stringContaining('badge-success'),
    });
    expect(render({ health: 'ok', hasToken: true, tokenExpiresAt: inDays(3) }).text).toBe('Vence pronto');
    expect(render({ health: 'ok', hasToken: true, tokenExpiresAt: inDays(-1) }).text).toBe('Reconectar');
    expect(render({ health: 'ok', hasToken: false }).text).toBe('Sin token');
  });

  it('C8: "Reconectar" en rojo, con el motivo al pasar el cursor', () => {
    const v = render({ health: 'needs_reconnect', hasToken: true, lastError: 'Token vencido' });
    expect(v.text).toBe('Reconectar');
    expect(v.cls).toContain('badge-danger');
    expect(v.title).toBe('Token vencido');
  });
});
