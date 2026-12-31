import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

declare const paypal: any;

@Injectable({ providedIn: 'root' })
export class PayPalSdkService {
  private readonly clientId = (environment as any).paypalClientId || '';
  private readonly sdkHost = (environment as any).paypalMode === 'live' ? 'https://www.paypal.com' : 'https://www.sandbox.paypal.com';
  private activeCurrency = '';
  private readyCurrency = '';
  private pending: Promise<any> | null = null;

  load(currency = 'GBP'): Promise<any> {
    if (!this.clientId) {
      return Promise.reject(new Error('PayPal is not configured for this site yet.'));
    }

    const cur = (currency || 'GBP').trim().toUpperCase();
    if (this.readyCurrency === cur && typeof paypal !== 'undefined') {
      return Promise.resolve(paypal);
    }
    if (this.pending && this.activeCurrency === cur) {
      return this.pending;
    }

    document.getElementById('paypal-sdk')?.remove();
    (window as any).paypal = undefined;
    this.readyCurrency = '';
    this.activeCurrency = cur;

    this.pending = new Promise<any>((resolve, reject) => {
      const script = document.createElement('script');
      script.id = 'paypal-sdk';
      script.src = `${this.sdkHost}/sdk/js?client-id=${encodeURIComponent(this.clientId)}&currency=${encodeURIComponent(cur)}`;
      script.onload = () => {
        if (this.activeCurrency !== cur) return;
        if (typeof paypal === 'undefined') {
          reject(new Error('Unable to load PayPal right now.'));
          return;
        }
        this.readyCurrency = cur;
        resolve(paypal);
      };
      script.onerror = () => reject(new Error('Unable to load PayPal right now.'));
      document.body.appendChild(script);
    }).catch(err => {
      if (this.activeCurrency === cur) {
        this.activeCurrency = '';
        document.getElementById('paypal-sdk')?.remove();
      }
      throw err;
    }).finally(() => {
      this.pending = null;
    });

    return this.pending;
  }
}
