import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Ficha legal de la empresa (HU105). */
export interface LegalProfile {
  legalName: string;
  ruc?: string;
  address: string;
  privacyEmail: string;
  website?: string;
  retentionMonths: number;
  enabled: boolean;
  acceptedAt?: string;
  updatedAt?: string;
}

export interface LegalProfileInput extends Omit<LegalProfile, 'acceptedAt' | 'updatedAt'> {
  accepted?: boolean;
}

export interface LegalUrls {
  privacy: string;
  terms: string;
  deletion: string;
}

export interface LegalPagesState {
  slug: string;
  profile: LegalProfile | null;
  urls: LegalUrls;
  suggested: Partial<LegalProfile>;
}

export type DeletionStatus = 'pending' | 'done' | 'rejected';

export interface DeletionRequest {
  _id: string;
  code: string;
  phone?: string;
  email?: string;
  comment?: string;
  status: DeletionStatus;
  reason?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  deleted?: { contacts: number; conversations: number };
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class LegalPagesApiService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/legal-pages`;

  getMine(): Observable<LegalPagesState> {
    return this.http.get<LegalPagesState>(`${this.base}/me`);
  }

  save(input: LegalProfileInput): Observable<LegalPagesState> {
    return this.http.put<LegalPagesState>(`${this.base}/me`, input);
  }

  listRequests(): Observable<DeletionRequest[]> {
    return this.http.get<DeletionRequest[]>(`${this.base}/requests`);
  }

  approve(id: string): Observable<DeletionRequest> {
    return this.http.post<DeletionRequest>(`${this.base}/requests/${id}/approve`, {});
  }

  reject(id: string, reason: string): Observable<DeletionRequest> {
    return this.http.post<DeletionRequest>(`${this.base}/requests/${id}/reject`, { reason });
  }
}
