import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractData } from './api-response.helper';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly baseUrl = `${environment.apiUrl}/contact`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<ContactMessage[]> {
    return this.http.get(this.baseUrl).pipe(extractData<ContactMessage[]>());
  }

  markRead(id: string, isRead: boolean): Observable<ContactMessage> {
    return this.http
      .patch(`${this.baseUrl}/${id}/read`, { isRead })
      .pipe(extractData<ContactMessage>());
  }

  deleteMessage(id: string): Observable<string> {
    return this.http.delete(`${this.baseUrl}/${id}`).pipe(extractData<string>());
  }
}