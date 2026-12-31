import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { lastValueFrom } from 'rxjs';
import { WorkshopService } from '../../../core/services/workshop.service';
import { Workshop } from '../../../core/models/workshop.model';
import { CloudinaryUploadService } from '../../../core/services/cloudinary-upload.service';
import { ToastService } from '../../../core/services/toast.service';
import { RegistrationFeeService } from '../../../core/services/registration-fee.service';
import { RegistrationFee } from '../../../core/models/registration-fee.model';

@Component({
  selector: 'app-admin-workshops',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-workshops.html',
  styleUrl: './admin-workshops.scss'
})
export class AdminWorkshops implements OnInit {
  workshops: Workshop[] = [];
  fees: RegistrationFee[] = [];
  feeByKey: Record<string, RegistrationFee> = {};
  showForm = false;
  editingId: string | null = null;
  viewMode: 'table' | 'cards' = 'cards';
  minDate = new Date().toISOString().split('T')[0];
  selectedCoverFile: File | null = null;
  coverPreview: string = '';
  submitting = false;

  form = {
    title: '',
    description: '',
    date: '',
    dateTba: false,
    time: '',
    location: '',
    coverImage: '',
    coverImagePublicId: '',
    ctaText: 'Reserve Spot',
    ctaLink: 'https://stringsofyoga.com/workshops',
    featured: false,
    feeAmount: null as number | null,
    feeDiscountAmount: null as number | null,
    feeCurrency: 'GBP',
    onlineRegistration: false
  };

  private readonly cloudinary = inject(CloudinaryUploadService);

  private readonly toast = inject(ToastService);

  private readonly feeService = inject(RegistrationFeeService);

  constructor(private workshopService: WorkshopService) {}

  ngOnInit(): void {
    this.workshopService.workshops$.subscribe(workshops => {
      this.workshops = workshops;
    });
    this.loadFees();
  }

  private loadFees(): void {
    this.feeService.getAll().subscribe({
      next: fees => {
        this.fees = fees;
        this.feeByKey = {};
        for (const fee of fees) {
          this.feeByKey[`${fee.eventType}:${fee.eventId}`] = fee;
        }
      },
      error: () => {
        this.fees = [];
        this.feeByKey = {};
      }
    });
  }

  getFee(workshop: Workshop): RegistrationFee | undefined {
    return this.feeByKey[`workshop:${workshop.id}`];
  }

  get missingFeeWorkshops(): Workshop[] {
    return this.workshops.filter(w => !this.getFee(w)?.active);
  }

  openCreateForm(): void {
    this.resetForm();
    this.showForm = true;
    this.editingId = null;
    this.lockBodyScroll(true);
  }

  openEditForm(workshop: Workshop): void {
    const fee = this.getFee(workshop);
    this.form = {
      title: workshop.title,
      description: workshop.description,
      date: workshop.date || '',
      dateTba: !!workshop.dateTba || !workshop.date,
      time: workshop.time || '',
      location: workshop.location,
      coverImage: workshop.coverImage,
      coverImagePublicId: (workshop as any).coverImagePublicId || '',
      ctaText: workshop.ctaText,
      ctaLink: workshop.ctaLink,
      featured: workshop.featured,
      feeAmount: fee?.amount ?? null,
      feeDiscountAmount: fee?.discountAmount ?? null,
      feeCurrency: fee?.currency || 'GBP',
      onlineRegistration: !!fee?.active
    };
    this.editingId = workshop.id;
    this.showForm = true;
    this.lockBodyScroll(true);
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.resetForm();
    this.lockBodyScroll(false);
  }

  lockBodyScroll(lock: boolean): void {
    if (lock) {
      document.body.classList.add('no-scroll');
    } else {
      document.body.classList.remove('no-scroll');
    }
  }

  resetForm(): void {
    this.form = {
      title: '',
      description: '',
      date: '',
      dateTba: false,
      time: '',
      location: '',
      coverImage: '',
      coverImagePublicId: '',
      ctaText: 'Reserve Spot',
      ctaLink: 'https://stringsofyoga.com/workshops',
      featured: false,
      feeAmount: null,
      feeDiscountAmount: null,
      feeCurrency: 'GBP',
      onlineRegistration: false
    };
    this.selectedCoverFile = null;
    this.coverPreview = '';
  }

  onCoverSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.selectedCoverFile = file;
    this.form.coverImage = '';
    this.form.coverImagePublicId = '';

    const reader = new FileReader();
    reader.onload = e => this.coverPreview = e.target?.result as string;
    reader.readAsDataURL(file);
  }

  onCoverImageRemoved(): void {
    this.form.coverImage = '';
    this.form.coverImagePublicId = '';
    this.selectedCoverFile = null;
    this.coverPreview = '';
  }

  async onSubmit(): Promise<void> {
    if (!this.form.title.trim() || this.submitting) return;
    if (this.form.dateTba) this.form.date = '';
    if (!this.form.dateTba && this.form.date && !this.editingId && new Date(this.form.date) < new Date(new Date().toDateString())) {
      return;
    }

    const amount = Number(this.form.feeAmount);
    const discountAmount = Number(this.form.feeDiscountAmount);
    const existingFee = this.editingId ? this.getFee({ id: this.editingId } as Workshop) : undefined;
    if (this.form.onlineRegistration && (!amount || amount <= 0)) {
      this.toast.error('Enter an online registration fee greater than 0.');
      return;
    }
    if (discountAmount > 0 && discountAmount >= amount) {
      this.toast.error('Discounted price must be less than the regular fee.');
      return;
    }

    this.submitting = true;

    if (this.selectedCoverFile) {
      try {
        const result = await lastValueFrom(this.cloudinary.uploadFile(this.selectedCoverFile, 'soy/workshops'));
        if (result) {
          this.form.coverImage = result.secure_url;
          this.form.coverImagePublicId = result.public_id;
        }
      } catch {
        this.submitting = false;
        this.toast.error('Image upload failed. Please try again.');
        return;
      }
    }

    const workshopData: any = {
      title: this.form.title,
      description: this.form.description,
      date: this.form.dateTba ? null : (this.form.date || null),
      dateTba: this.form.dateTba,
      time: this.form.time || null,
      location: this.form.location,
      coverImage: this.form.coverImage,
      ctaText: this.form.ctaText,
      ctaLink: this.form.ctaLink,
      featured: this.form.featured
    };

    if (this.form.coverImagePublicId) {
      workshopData.coverImagePublicId = this.form.coverImagePublicId;
    }

    const feePayload = this.form.onlineRegistration || amount > 0 || !!existingFee
      ? {
          eventType: 'workshop',
          eventId: this.editingId || '',
          eventTitle: this.form.title.trim(),
          amount: amount > 0 ? amount : (existingFee?.amount || 1),
          discountAmount: discountAmount > 0 ? discountAmount : null,
          currency: (this.form.feeCurrency || 'GBP').trim().toUpperCase(),
          active: this.form.onlineRegistration
        }
      : null;

    const wasEditing = !!this.editingId;
    const request = this.editingId
      ? this.workshopService.updateWorkshop(this.editingId, workshopData)
      : this.workshopService.addWorkshop(workshopData);

    try {
      const saved = await lastValueFrom(request);
      if (feePayload) {
        feePayload.eventId = saved.id || feePayload.eventId;
        try {
          await lastValueFrom(this.feeService.upsert(feePayload));
        } catch {
          this.toast.info('Workshop saved, but the registration fee could not be saved. Set it from the workshop edit form.');
        }
      }
      this.submitting = false;
      this.closeForm();
      this.loadFees();
      this.toast.success(wasEditing ? 'Workshop updated successfully.' : 'Workshop published successfully.');
    } catch {
      this.submitting = false;
      this.toast.error('Failed to save workshop. Please try again.');
    }
  }

  onDelete(workshop: Workshop): void {
    if (confirm(`Delete "${workshop.title}"?`)) {
      this.workshopService.deleteWorkshop(workshop.id).subscribe({
        next: () => this.toast.success('Workshop deleted.'),
        error: () => this.toast.error('Failed to delete workshop.')
      });
    }
  }

  displayDate(workshop: Workshop): string {
    return workshop.dateTba ? 'To be announced' : this.formatDate(workshop.date);
  }

  formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return 'Date to be announced';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'Date to be announced';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  toggleFeatured(workshop: Workshop): void {
    this.workshopService.toggleFeatured(workshop.id).subscribe({
      next: () => this.toast.success(workshop.featured ? 'Removed from featured workshops.' : 'Added to featured workshops.'),
      error: () => this.toast.error('Update failed. Please try again.')
    });
  }
}

