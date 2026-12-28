import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActionMenuComponent } from './action-menu';

@Component({
  standalone: true,
  imports: [ActionMenuComponent],
  template: `<app-action-menu name="Más"><button role="menuitem" (click)="hit = 'a'">A</button><button role="menuitem">B</button></app-action-menu>`,
})
class Host { hit = ''; }

describe('ActionMenuComponent', () => {
  it('abre, se recorre con flechas, elige y se cierra devolviendo el foco', async () => {
    const f = TestBed.createComponent(Host);
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const trigger = el.querySelector<HTMLButtonElement>('.trigger')!;
    expect(trigger.getAttribute('aria-label')).toBe('Más');
    trigger.focus();
    trigger.click();
    await f.whenStable();
    f.detectChanges();
    const menu = el.querySelector<HTMLElement>('[role="menu"]')!;
    const [a, b] = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const key = (k: string) => menu.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    key('End');
    expect(document.activeElement).toBe(b);
    key('ArrowDown');
    expect(document.activeElement).toBe(a);
    a.click();
    await f.whenStable();
    f.detectChanges();
    expect(f.componentInstance.hit).toBe('a');
    expect(el.querySelector('[role="menu"]')).toBeNull();
    f.nativeElement.remove();
  });
});
