import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DiscountService } from '../../../core/services/discount.service';
import { ToastService } from '../../../core/services/toast.service';
import { PersonalizedDiscount } from '../../../core/models/personalized-discount.model';

@Component({
  selector: 'app-admin-discounts',
  imports: [CommonModule],
  templateUrl: './admin-discounts.html',
  styleUrl: './admin-discounts.scss'
})
export class AdminDiscounts implements OnInit {
  private readonly discountService = inject(DiscountService);
  private readonly toast = inject(ToastService);

  discounts: PersonalizedDiscount[] = [];
  loading = true;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.discountService.getAll().subscribe({
      next: data => {
        this.discounts = data || [];
        this.loading = false;
      },
      error: () => {
        this.discounts = [];
        this.loading = false;
        this.toast.error('Failed to load discounts.');
      }
    });
  }

  send(d: PersonalizedDiscount): void {
    this.discountService.send(d.id, 'email').subscribe({
      next: updated => {
        this.discounts = this.discounts.map(x => x.id === updated.id ? updated : x);
        if (updated.deliveryStatus === 'SENT') {
          this.toast.success('Discount sent.');
        } else {
          this.toast.success('Offer ready — use Copy Link to share it directly.');
        }
      },
      error: () => this.toast.error('Failed to send discount.')
    });
  }

  copyLink(d: PersonalizedDiscount): void {
    this.discountService.send(d.id, 'email').subscribe({
      next: async updated => {
        this.discounts = this.discounts.map(x => x.id === updated.id ? updated : x);
        if (!updated.offerLink) {
          this.toast.error('Could not generate the offer link.');
          return;
        }
        try {
          await navigator.clipboard.writeText(updated.offerLink);
          this.toast.success('Offer link copied — share it with the customer.');
        } catch {
          this.toast.error('Could not copy the link to clipboard.');
        }
      },
      error: () => this.toast.error('Failed to generate offer link.')
    });
  }

  revoke(d: PersonalizedDiscount): void {
    if (!confirm(`Revoke discount ${d.displayCode}?`)) return;
    this.discountService.revoke(d.id).subscribe({
      next: updated => {
        this.discounts = this.discounts.map(x => x.id === updated.id ? updated : x);
        this.toast.success('Discount revoked.');
      },
      error: () => this.toast.error('Failed to revoke discount.')
    });
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
}