import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogFocusDirective } from './dialog-focus';

@Component({
  standalone: true,
  imports: [DialogFocusDirective],
  template: `
    <button id="opener">Abrir</button>
    @if (open()) {
      <div id="dlg" role="dialog" [appDialogFocus]="modal()" (dialogEscape)="escapes = escapes + 1">
        <button id="a">A</button><button id="x" disabled>X</button><button id="b">B</button>
      </div>
    }
  `,
})
class HostComponent { open = signal(false); modal = signal(true); escapes = 0; }

describe('DialogFocusDirective', () => {
  let f: ComponentFixture<HostComponent>;
  const get = (id: string) => document.getElementById(id)!;
  const key = (el: HTMLElement, k: string, shiftKey = false) => {
    const e = new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e;
  };
  const open = async () => {
    get('opener').focus();
    f.componentInstance.open.set(true);
    f.detectChanges();
    await f.whenStable();
  };

  beforeEach(() => {
    f = TestBed.createComponent(HostComponent);
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
  });
  afterEach(() => f.nativeElement.remove());

  it('enfoca el primer control al abrir y devuelve el foco al cerrar', async () => {
    await open();
    expect(document.activeElement).toBe(get('a'));
    f.componentInstance.open.set(false);
    f.detectChanges();
    expect(document.activeElement).toBe(get('opener'));
  });

  it('Tab da la vuelta en los dos sentidos y salta los deshabilitados', async () => {
    await open();
    get('b').focus();
    expect(key(get('b'), 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(get('a'));
    key(get('a'), 'Tab', true);
    expect(document.activeElement).toBe(get('b'));
  });

  it('Escape avisa sin llegar al resto de la página', async () => {
    await open();
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    key(get('a'), 'Escape');
    document.removeEventListener('keydown', outside);
    expect(f.componentInstance.escapes).toBe(1);
    expect(outside).not.toHaveBeenCalled();
  });

  it('sin modo modal no mueve ni retiene el foco', async () => {
    f.componentInstance.modal.set(false);
    await open();
    expect(document.activeElement).toBe(get('opener'));
    get('b').focus();
    expect(key(get('b'), 'Tab').defaultPrevented).toBe(false);
  });
});
