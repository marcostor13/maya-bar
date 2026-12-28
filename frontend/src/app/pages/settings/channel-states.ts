import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { EmailAccountsApiService } from '../../core/api/email-accounts-api.service';
import { ResendApiService } from '../../core/api/resend-api.service';
import { SmsApiService } from '../../core/api/sms-api.service';
import type { ChannelStateKey } from './settings-sections';

export type ChannelState = 'ok' | 'reconnect' | 'none';

/** Estado de cada canal para la lista de Configuración. El que no se pueda leer se queda sin estado. */
@Injectable()
export class ChannelStates {
  private accounts = inject(AccountsApiService);
  private email = inject(EmailAccountsApiService);
  private resend = inject(ResendApiService);
  private sms = inject(SmsApiService);
  private http = inject(HttpClient);

  readonly states = signal<Partial<Record<ChannelStateKey, ChannelState>>>({});

  load(only?: ChannelStateKey, canWebchat = true) {
    const want = (...keys: ChannelStateKey[]) => !only || keys.includes(only);
    const on = (v: boolean): ChannelState => (v ? 'ok' : 'none');
    if (want('whatsapp', 'instagram', 'messenger')) {
      this.read(this.accounts.getChannelsOverview(), list => Object.fromEntries(list.map(c => [
        c.channel,
        c.accounts.some(a => a.health === 'needs_reconnect') ? 'reconnect' : on(c.accounts.some(a => a.active)),
      ])));
    }
    if (want('email')) this.read(this.email.list(), l => {
      const active = l.filter(a => a.active);
      return { email: active.some(a => a.status === 'error' || a.status === 'disconnected') ? 'reconnect' : on(active.length > 0) };
    });
    if (want('resend')) this.read(this.resend.getConfig(), c => ({ resend: on(c.enabled && c.hasKey) }));
    if (want('sms')) this.read(this.sms.getConfig(), c => ({ sms: on(c.enabled) }));
    if (canWebchat && want('webchat'))
      this.read(this.http.get<{ active: boolean }>(`${environment.apiUrl}/webchat/widget`), w => ({ webchat: on(w.active) }));
  }

  private read<T>(source: Observable<T>, to: (v: T) => Partial<Record<ChannelStateKey, ChannelState>>) {
    source.subscribe({ next: v => this.states.update(s => ({ ...s, ...to(v) })), error: () => undefined });
  }
}
