import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractData, toCamelCase } from './api-response.helper';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  subscribedAt: string;
}

@Injectable({ providedIn: 'root' })
export class NewsletterService {
  private readonly baseUrl = `${environment.apiUrl}/newsletter`;

  private subscribersSubject = new BehaviorSubject<NewsletterSubscriber[]>([]);
  subscribers$ = this.subscribersSubject.asObservable();

  constructor(private readonly http: HttpClient) {}

  subscribe(email: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/subscribe`, { email });
  }

  loadSubscribers(): void {
    this.http.get(this.baseUrl).pipe(
      extractData<NewsletterSubscriber[]>(),
      map(list => toCamelCase<NewsletterSubscriber[]>(list))
    ).subscribe({
      next: subscribers => this.subscribersSubject.next(subscribers || []),
      error: () => this.subscribersSubject.next([])
    });
  }

  getSubscribers(): NewsletterSubscriber[] {
    return this.subscribersSubject.getValue();
  }

  delete(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        const subscribers = this.subscribersSubject.getValue();
        this.subscribersSubject.next(subscribers.filter(s => s.id !== id));
      })
    );
  }
}