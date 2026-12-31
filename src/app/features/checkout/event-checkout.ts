import { Component, ElementRef, OnDestroy, OnInit, ViewChild, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CheckoutService } from '../../core/services/checkout.service';
import { PayPalSdkService } from '../../core/services/paypal-sdk.service';
import { EventCheckoutDto } from '../../core/models/event-checkout.model';
import { environment } from '../../../environments/environment';
import { EnquiryModal } from '../../shared/components/enquiry-modal/enquiry-modal';
import { Observable, lastValueFrom } from 'rxjs';

declare const paypal: any;

@Component({
  selector: 'app-event-checkout',
  standalone: true,
  imports: [CommonModule, RouterLink, EnquiryModal],
  templateUrl: './event-checkout.html',
  styleUrl: './event-checkout.scss'
})
export class EventCheckout implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly checkoutService = inject(CheckoutService);
  private readonly paypalSdk = inject(PayPalSdkService);
  private readonly cdr = inject(ChangeDetectorRef);
  private destroyed = false;
  private orderRequest?: Observable<{ orderId: string }>;

  @ViewChild('paypalContainer') paypalContainer?: ElementRef<HTMLElement>;

  eventType = '';
  eventId = '';
  customerKey = '';
  loading = true;
  paying = false;
  errorMessage = '';
  successMessage = '';
  event: EventCheckoutDto | null = null;
  paypalClientId = environment.paypalClientId || '';
  pendingOrderId = '';
  preparingOrder = false;
  showEnquiry = false;
  enquirySent = false;

  ngOnInit(): void {
    this.eventType = this.route.snapshot.queryParamMap.get('type') || this.route.snapshot.queryParamMap.get('eventType') || '';
    this.eventId = this.route.snapshot.queryParamMap.get('id') || this.route.snapshot.queryParamMap.get('eventId') || '';
    this.customerKey = localStorage.getItem('soy_customer_key') || '';
    if (!this.customerKey) {
      this.customerKey = `web:${(crypto as any).randomUUID ? (crypto as any).randomUUID() : Math.random().toString(36).slice(2)}`;
      localStorage.setItem('soy_customer_key', this.customerKey);
    }

    if (!this.eventType || !this.eventId) {
      this.loading = false;
      this.errorMessage = 'This registration link is invalid.';
      return;
    }

    this.checkoutService.validateEvent(this.eventType, this.eventId, this.customerKey).subscribe({
      next: (event: EventCheckoutDto) => {
        this.event = event;
        this.loading = false;
        this.loadPayPalSdk();
      },
      error: (err: any) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Online registration is not available for this event.';
      }
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  private prepareOrder(): Promise<string> {
    if (this.orderRequest) {
      return lastValueFrom(this.orderRequest).then((res: { orderId: string }) => {
        this.pendingOrderId = res.orderId;
        return res.orderId;
      }).catch((err: any) => {
        this.errorMessage = err?.error?.message || 'Unable to start PayPal checkout.';
        throw err;
      });
    }

    this.preparingOrder = true;
    this.errorMessage = '';
    this.orderRequest = this.checkoutService.createEventPaypalOrder({
      eventType: this.eventType,
      eventId: this.eventId,
      customerKey: this.customerKey
    });

    return lastValueFrom(this.orderRequest).then((res: { orderId: string }) => {
      this.pendingOrderId = res.orderId;
      return res.orderId;
    }).catch((err: any) => {
      this.errorMessage = err?.error?.message || 'Unable to start PayPal checkout.';
      throw err;
    }).finally(() => {
      this.orderRequest = undefined;
      this.preparingOrder = false;
    });
  }

  private loadPayPalSdk(): void {
    this.paypalSdk.load(this.event?.currency || 'GBP').then(() => {
      if (this.destroyed) return;
      this.cdr.detectChanges();
      this.renderPayPalButton();
    }).catch((err: any) => {
      if (!this.destroyed) this.errorMessage = err?.message || 'Unable to load PayPal right now.';
    });
  }

  private renderPayPalButton(): void {
    const container = this.paypalContainer?.nativeElement;
    if (typeof paypal === 'undefined' || !container || !this.event) return;
    container.innerHTML = '';
    Promise.resolve(paypal.Buttons({
      style: { layout: 'vertical', shape: 'pill' },
      createOrder: () => {
        this.paying = true;
        this.pendingOrderId = '';
        return this.prepareOrder().finally(() => {
          this.paying = false;
        });
      },
      onApprove: (data: any) => {
        this.paying = true;
        this.checkoutService.captureEventPaypalOrder({ paypalOrderId: data.orderID }).subscribe({
          next: () => {
            this.paying = false;
            this.pendingOrderId = '';
            this.successMessage = 'Registration confirmed. Thank you for your payment.';
            this.event = null;
          },
          error: (err: any) => {
            this.paying = false;
            this.pendingOrderId = '';
            this.errorMessage = err?.error?.message || 'Payment could not be confirmed.';
          }
        });
      },
      onCancel: () => {
        this.paying = false;
        this.pendingOrderId = '';
        this.errorMessage = 'Payment was cancelled. You can try again.';
      },
      onError: () => {
        this.paying = false;
        this.pendingOrderId = '';
        this.errorMessage = 'PayPal could not complete the request. Please try again.';
      }
    }).render(container)).catch(() => {
      if (!this.destroyed) this.errorMessage = 'Unable to display PayPal right now. Please refresh and try again.';
    });
  }
}
