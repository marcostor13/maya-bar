import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ChannelsOverviewComponent } from './channels-overview';
import { AccountsApiService } from '../../core/api/accounts-api.service';

describe('ChannelsOverviewComponent (HU118)', () => {
  it('C3: muestra el estado de cada canal con texto y la acción siguiente', () => {
    const api = {
      getChannelsOverview: vi.fn(() => of([
        { channel: 'whatsapp', lastActivityAt: '2026-12-16T10:00:00Z', accounts: [{ _id: 'w', label: 'WA', handle: null, active: true, health: 'ok', lastError: null, tokenExpiresAt: null }] },
        { channel: 'instagram', lastActivityAt: null, accounts: [{ _id: 'i', label: 'IG', handle: null, active: true, health: 'needs_reconnect', lastError: 'x', tokenExpiresAt: null }] },
        { channel: 'messenger', lastActivityAt: null, accounts: [] },
      ])),
    };
    TestBed.configureTestingModule({
      imports: [ChannelsOverviewComponent],
      providers: [provideRouter([]), { provide: AccountsApiService, useValue: api }],
    });
    const f = TestBed.createComponent(ChannelsOverviewComponent);
    f.detectChanges();
    const rows = f.componentInstance.rows();
    expect(rows.map((r) => [r.key, r.stateText, r.action])).toEqual([
      ['whatsapp', 'Funcionando', 'Gestionar'],
      ['instagram', 'Reconectar', 'Reconectar'],
      ['messenger', 'Sin conectar', 'Conectar'],
    ]);
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Último mensaje');
    expect(text).toContain('Sin conectar');
  });
});
