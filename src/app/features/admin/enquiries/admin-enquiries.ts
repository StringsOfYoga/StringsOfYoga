import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnquiryService } from '../../../core/services/enquiry.service';
import { DiscountService } from '../../../core/services/discount.service';
import { ToastService } from '../../../core/services/toast.service';
import { RegistrationEnquiry } from '../../../core/models/registration-enquiry.model';
import { PersonalizedDiscount } from '../../../core/models/personalized-discount.model';

@Component({
  selector: 'app-admin-enquiries',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-enquiries.html',
  styleUrl: './admin-enquiries.scss'
})
export class AdminEnquiries implements OnInit {
  private readonly enquiryService = inject(EnquiryService);
  private readonly discountService = inject(DiscountService);
  private readonly toast = inject(ToastService);

  enquiries: RegistrationEnquiry[] = [];
  discounts: PersonalizedDiscount[] = [];
  loading = true;
  statusFilter: string = 'all';

  selected: RegistrationEnquiry | null = null;
  detailOpen = false;

  responseDraft = '';
  savingResponse = false;

  showGenerate = false;
  generating = false;
  genForm = {
    discountType: 'Percentage',
    discountValue: 10,
    expiryPreset: '7d',
    customExpiresAt: '',
    notes: ''
  };

  ngOnInit(): void {
    this.load();
    this.loadDiscounts();
  }

  load(): void {
    this.loading = true;
    this.enquiryService.getAll(this.statusFilter === 'all' ? undefined : this.statusFilter).subscribe({
      next: data => {
        this.enquiries = data || [];
        this.loading = false;
      },
      error: () => {
        this.enquiries = [];
        this.loading = false;
        this.toast.error('Failed to load enquiries.');
      }
    });
  }

  loadDiscounts(): void {
    this.discountService.getAll().subscribe({
      next: data => this.discounts = data || [],
      error: () => {}
    });
  }

  setFilter(value: string): void {
    this.statusFilter = value;
    this.load();
  }

  get filtered(): RegistrationEnquiry[] {
    return this.enquiries;
  }

  openDetail(item: RegistrationEnquiry): void {
    this.selected = item;
    this.detailOpen = true;
    this.responseDraft = item.adminResponse || '';
    this.showGenerate = false;
  }

  closeDetail(): void {
    this.detailOpen = false;
    this.selected = null;
    this.showGenerate = false;
  }

  saveResponse(): void {
    if (!this.selected) return;
    this.savingResponse = true;
    this.enquiryService.update(this.selected.id, { status: 'RESPONDED', adminResponse: this.responseDraft }).subscribe({
      next: updated => {
        this.savingResponse = false;
        this.selected = updated;
        this.enquiries = this.enquiries.map(e => e.id === updated.id ? updated : e);
        this.toast.success('Response saved.');
      },
      error: () => {
        this.savingResponse = false;
        this.toast.error('Failed to save response.');
      }
    });
  }

  markInReview(): void {
    if (!this.selected) return;
    this.enquiryService.update(this.selected.id, { status: 'IN_REVIEW' }).subscribe({
      next: updated => {
        this.selected = updated;
        this.enquiries = this.enquiries.map(e => e.id === updated.id ? updated : e);
        this.toast.success('Marked in review.');
      },
      error: () => this.toast.error('Failed to update status.')
    });
  }

  closeEnquiry(): void {
    if (!this.selected) return;
    this.enquiryService.update(this.selected.id, { status: 'CLOSED' }).subscribe({
      next: updated => {
        this.selected = updated;
        this.enquiries = this.enquiries.map(e => e.id === updated.id ? updated : e);
        this.toast.success('Enquiry closed.');
      },
      error: () => this.toast.error('Failed to close enquiry.')
    });
  }

  openGenerate(): void {
    this.showGenerate = true;
    this.genForm = { discountType: 'Percentage', discountValue: 10, expiryPreset: '7d', customExpiresAt: '', notes: '' };
  }

  generateDiscount(): void {
    if (!this.selected) return;
    this.generating = true;
    this.discountService.generate(this.selected.id, {
      discountType: this.genForm.discountType,
      discountValue: Number(this.genForm.discountValue) || 0,
      expiryPreset: this.genForm.expiryPreset,
      customExpiresAt: this.genForm.expiryPreset === 'custom' ? (this.genForm.customExpiresAt || null) : null,
      notes: this.genForm.notes || ''
    }).subscribe({
      next: res => {
        this.generating = false;
        this.showGenerate = false;
        this.toast.success(`Discount ${res.discount.displayCode} generated.`);
        this.load();
        this.loadDiscounts();
      },
      error: (err: any) => {
        this.generating = false;
        this.toast.error(err?.error?.message || 'Failed to generate discount.');
      }
    });
  }

  discountForSelected(id: string): PersonalizedDiscount[] {
    return this.discounts.filter(d => d.enquiryId === id);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
}