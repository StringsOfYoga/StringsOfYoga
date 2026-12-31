import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractData } from './api-response.helper';
import { RegistrationFee } from '../models/registration-fee.model';

@Injectable({ providedIn: 'root' })
export class RegistrationFeeService {
  private readonly baseUrl = `${environment.apiUrl}/registrationfees`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<RegistrationFee[]> {
    return this.http.get(this.baseUrl).pipe(extractData<RegistrationFee[]>(), map(d => d ?? []));
  }

  getOne(eventType: string, eventId: string): Observable<RegistrationFee> {
    return this.http.get(`${this.baseUrl}/${encodeURIComponent(eventType)}/${encodeURIComponent(eventId)}`).pipe(extractData<RegistrationFee>());
  }

  upsert(payload: Partial<RegistrationFee>): Observable<RegistrationFee> {
    return this.http.put(this.baseUrl, payload).pipe(extractData<RegistrationFee>());
  }
}