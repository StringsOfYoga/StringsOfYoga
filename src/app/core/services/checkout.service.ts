import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractData } from './api-response.helper';
import { DiscountPublicDto } from '../models/discount-public.model';
import { EventCheckoutDto } from '../models/event-checkout.model';

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly baseUrl = `${environment.apiUrl}/checkout`;

  constructor(private readonly http: HttpClient) {}

  validateOffer(token: string, customerKey: string): Observable<DiscountPublicDto> {
    return this.http.post(`${this.baseUrl}/validate-offer`, { token, customerKey }).pipe(extractData<DiscountPublicDto>());
  }

  createPaypalOrder(payload: { token: string; customerKey: string; customerName?: string; customerEmail?: string }): Observable<{ orderId: string; amount: number; currency: string }> {
    return this.http.post(`${this.baseUrl}/paypal/create-order`, payload).pipe(extractData<{ orderId: string; amount: number; currency: string }>());
  }

  capturePaypalOrder(payload: { token: string; paypalOrderId: string }): Observable<{ registrationId: string; status: string; amount: number; currency: string }> {
    return this.http.post(`${this.baseUrl}/paypal/capture-order`, payload).pipe(extractData<{ registrationId: string; status: string; amount: number; currency: string }>());
  }

  validateEvent(eventType: string, eventId: string, customerKey: string): Observable<EventCheckoutDto> {
    return this.http.post(`${this.baseUrl}/event/validate`, { eventType, eventId, customerKey }).pipe(extractData<EventCheckoutDto>());
  }

  createEventPaypalOrder(payload: { eventType: string; eventId: string; customerKey: string; customerName?: string; customerEmail?: string }): Observable<{ orderId: string; amount: number; currency: string }> {
    return this.http.post(`${this.baseUrl}/event/paypal/create-order`, payload).pipe(extractData<{ orderId: string; amount: number; currency: string }>());
  }

  captureEventPaypalOrder(payload: { paypalOrderId: string }): Observable<{ registrationId: string; status: string; amount: number; currency: string }> {
    return this.http.post(`${this.baseUrl}/event/paypal/capture-order`, payload).pipe(extractData<{ registrationId: string; status: string; amount: number; currency: string }>());
  }
}