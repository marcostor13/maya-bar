import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ChannelConnectWizardComponent } from './channel-connect-wizard';
import { AccountsApiService } from '../core/api/accounts-api.service';
import { ToastService } from './toast';

describe('ChannelConnectWizardComponent (HU118)', () => {
  const api = { getFirstMessage: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [ChannelConnectWizardComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: AccountsApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('C5: asigna el agente y detecta en vivo el primer mensaje', () => {
    api.getFirstMessage.mockReturnValueOnce(of({ received: false }))
      .mockReturnValue(of({ received: true, conversationId: 'c1', contactName: 'Ana' }));
    const f = TestBed.createComponent(ChannelConnectWizardComponent);
    f.componentRef.setInput('channel', 'instagram');
    f.componentRef.setInput('accountId', 'acc1');
    f.componentRef.setInput('accountLabel', '@tienda');
    f.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((r) => r.url.endsWith('/ai-agents')).flush([{ _id: 'ag1', name: 'Maya', instagramAccountIds: ['otra'] }]);

    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Instagram conectado');
    f.componentInstance.step.set(2);
    f.componentInstance.agentId = 'ag1';
    f.componentInstance.saveAgent();
    const patch = http.expectOne((r) => r.url.endsWith('/ai-agents/ag1'));
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ instagramAccountIds: ['otra', 'acc1'] });
    patch.flush({});
    expect(f.componentInstance.step()).toBe(3);

    vi.advanceTimersByTime(3000);
    expect(f.componentInstance.received()).toBe(false);
    vi.advanceTimersByTime(3000);
    f.detectChanges();
    expect(f.componentInstance.received()).toBe(true);
    expect(el.textContent).toContain('¡Llegó el primer mensaje!');
    expect(el.textContent).toContain('Ana');
    expect(api.getFirstMessage).toHaveBeenCalledWith('instagram', 'acc1', expect.any(String));
  });
});
