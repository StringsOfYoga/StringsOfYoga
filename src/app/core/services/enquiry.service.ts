import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractData } from './api-response.helper';
import { RegistrationEnquiry } from '../models/registration-enquiry.model';

@Injectable({ providedIn: 'root' })
export class EnquiryService {
  private readonly baseUrl = `${environment.apiUrl}/enquiries`;

  constructor(private readonly http: HttpClient) {}

  create(payload: Partial<RegistrationEnquiry> & { customerKey?: string }): Observable<RegistrationEnquiry> {
    return this.http.post(this.baseUrl, payload).pipe(extractData<RegistrationEnquiry>());
  }

  getAll(status?: string): Observable<RegistrationEnquiry[]> {
    let params = new HttpParams();
    if (status && status !== 'all') params = params.set('status', status);
    return this.http.get(this.baseUrl, { params }).pipe(extractData<RegistrationEnquiry[]>(), map(d => d ?? []));
  }

  getById(id: string): Observable<RegistrationEnquiry> {
    return this.http.get(`${this.baseUrl}/${id}`).pipe(extractData<RegistrationEnquiry>());
  }

  update(id: string, payload: { status?: string; adminResponse?: string }): Observable<RegistrationEnquiry> {
    return this.http.patch(`${this.baseUrl}/${id}`, payload).pipe(extractData<RegistrationEnquiry>());
  }
}