import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractData } from './api-response.helper';
import { PersonalizedDiscount } from '../models/personalized-discount.model';

@Injectable({ providedIn: 'root' })
export class DiscountService {
  private readonly baseUrl = `${environment.apiUrl}/discounts`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<PersonalizedDiscount[]> {
    return this.http.get(this.baseUrl).pipe(extractData<PersonalizedDiscount[]>(), map(d => d ?? []));
  }

  getById(id: string): Observable<PersonalizedDiscount> {
    return this.http.get(`${this.baseUrl}/${id}`).pipe(extractData<PersonalizedDiscount>());
  }

  generate(enquiryId: string, payload: { discountType: string; discountValue: number; expiryPreset: string; customExpiresAt?: string | null; notes: string }): Observable<{ discount: PersonalizedDiscount; token: string }> {
    return this.http.post(`${this.baseUrl}/generate/${enquiryId}`, payload).pipe(extractData<{ discount: PersonalizedDiscount; token: string }>());
  }

  send(id: string, channel = 'email'): Observable<PersonalizedDiscount> {
    return this.http.post(`${this.baseUrl}/${id}/send`, { channel }).pipe(extractData<PersonalizedDiscount>());
  }

  revoke(id: string): Observable<PersonalizedDiscount> {
    return this.http.post(`${this.baseUrl}/${id}/revoke`, {}).pipe(extractData<PersonalizedDiscount>());
  }
}