import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface StoreCatalogStatus {
  count: number;
  syncedAt: string | null;
  lastError: string | null;
  syncing: boolean;
}

export interface StoreStatus {
  connected: boolean;
  storeUrl: string | null;
  connectedAt: string | null;
  lastError: string | null;
  suggestedUrl: string | null;
  agents: number;
  catalog: StoreCatalogStatus | null;
}

export interface StoreEnabled {
  connected: boolean;
  storeUrl: string | null;
}

export interface StoreOrder {
  id: number;
  number: string;
  status: string;
  statusLabel: string;
  date: string | null;
  total: string;
  items: { name: string; quantity: number }[];
  shipping: string | null;
}

/** Tienda WooCommerce de la empresa (HU134). */
@Injectable({ providedIn: 'root' })
export class StoreApiService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/store`;

  /** Sin caché: al cambiar de empresa en la misma pestaña ya no valdría. */
  enabled(): Observable<StoreEnabled> {
    return this.http.get<StoreEnabled>(`${this.base}/enabled`).pipe(
      catchError(() => of({ connected: false, storeUrl: null })),
    );
  }

  status(): Observable<StoreStatus> {
    return this.http.get<StoreStatus>(`${this.base}/status`);
  }

  connect(storeUrl: string): Observable<{ url: string }> {
    return this.http.post<{ url: string }>(`${this.base}/connect`, { storeUrl });
  }

  connectManual(body: { storeUrl: string; consumerKey: string; consumerSecret: string }): Observable<unknown> {
    return this.http.post(`${this.base}/connect-manual`, body);
  }

  disconnect(): Observable<unknown> {
    return this.http.delete(this.base);
  }

  sync(): Observable<unknown> {
    return this.http.post(`${this.base}/sync`, {});
  }

  orders(customerId: string): Observable<StoreOrder[]> {
    return this.http.get<StoreOrder[]>(`${environment.apiUrl}/customers/${customerId}/store-orders`);
  }
}
