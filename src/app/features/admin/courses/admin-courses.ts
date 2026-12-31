import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CourseService } from '../../../core/services/course.service';
import { Course } from '../../../core/models/content.models';
import { ImagePicker } from '../../../shared/components/image-picker/image-picker';
import { ToastService } from '../../../core/services/toast.service';
import { RegistrationFeeService } from '../../../core/services/registration-fee.service';
import { RegistrationFee } from '../../../core/models/registration-fee.model';
import { lastValueFrom } from 'rxjs';

@Component({
  selector: 'app-admin-courses',
  imports: [CommonModule, FormsModule, ImagePicker],
  templateUrl: './admin-courses.html',
  styleUrl: './admin-courses.scss'
})
export class AdminCourses implements OnInit {
  courses: Course[] = [];
  fees: RegistrationFee[] = [];
  feeByKey: Record<string, RegistrationFee> = {};
  showForm = false;
  editingId: string | null = null;
  saving = false;
  errorMsg = '';

  form = {
    title: '',
    description: '',
    duration: '',
    level: '',
    format: '',
    image: '',
    slug: '',
    featured: false,
    feeAmount: null as number | null,
    feeDiscountAmount: null as number | null,
    feeCurrency: 'GBP',
    onlineRegistration: false
  };

  private readonly toast = inject(ToastService);
  private readonly feeService = inject(RegistrationFeeService);

  constructor(private readonly courseService: CourseService) {}

  ngOnInit(): void {
    this.courseService.courses$.subscribe(courses => {
      this.courses = courses;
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

  private courseEventId(course: Course): string {
    return course.slug || course.title;
  }

  getFee(course: Course): RegistrationFee | undefined {
    return this.feeByKey[`course:${this.courseEventId(course)}`];
  }

  get missingFeeCourses(): Course[] {
    return this.courses.filter(c => !this.getFee(c)?.active);
  }

  openCreateForm(): void {
    this.resetForm();
    this.editingId = null;
    this.showForm = true;
    this.lockBodyScroll(true);
  }

  openEditForm(course: Course): void {
    const fee = this.getFee(course);
    this.form = {
      title: course.title,
      description: course.description,
      duration: course.duration || '',
      level: course.level || '',
      format: course.format || '',
      image: course.image || '',
      slug: course.slug || '',
      featured: !!course.featured,
      feeAmount: fee?.amount ?? null,
      feeDiscountAmount: fee?.discountAmount ?? null,
      feeCurrency: fee?.currency || 'GBP',
      onlineRegistration: !!fee?.active
    };
    this.editingId = course.id;
    this.showForm = true;
    this.lockBodyScroll(true);
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.lockBodyScroll(false);
  }

  resetForm(): void {
    this.form = {
      title: '',
      description: '',
      duration: '',
      level: '',
      format: '',
      image: '',
      slug: '',
      featured: false,
      feeAmount: null,
      feeDiscountAmount: null,
      feeCurrency: 'GBP',
      onlineRegistration: false
    };
    this.errorMsg = '';
  }

  onTitleChange(title: string): void {
    if (!this.editingId && !this.form.slug) {
      this.form.slug = this.slugify(title);
    }
  }

  slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  }

  async onSubmit(): Promise<void> {
    if (!this.form.title.trim() || !this.form.slug.trim() || this.saving) return;

    const amount = Number(this.form.feeAmount);
    const discountAmount = Number(this.form.feeDiscountAmount);
    const existingFee = this.editingId ? this.feeByKey[`course:${this.form.slug.trim()}`] : undefined;
    if (this.form.onlineRegistration && (!amount || amount <= 0)) {
      this.toast.error('Enter an online booking fee greater than 0.');
      return;
    }
    if (discountAmount > 0 && discountAmount >= amount) {
      this.toast.error('Discounted price must be less than the regular fee.');
      return;
    }

    this.saving = true;
    this.errorMsg = '';

    const payload = {
      title: this.form.title.trim(),
      description: this.form.description.trim(),
      duration: this.form.duration.trim(),
      level: this.form.level.trim(),
      format: this.form.format.trim(),
      image: this.form.image.trim(),
      slug: this.form.slug.trim(),
      featured: this.form.featured
    };

    const request = this.editingId
      ? this.courseService.update(this.editingId, payload)
      : this.courseService.create(payload);

    const wasEditing = !!this.editingId;
    try {
      const saved = await lastValueFrom(request);
      if (this.form.onlineRegistration || amount > 0 || !!existingFee) {
        const feePayload = {
          eventType: 'course',
          eventId: saved.slug || saved.title || payload.slug,
          eventTitle: payload.title,
          amount: amount > 0 ? amount : (existingFee?.amount || 1),
          discountAmount: discountAmount > 0 ? discountAmount : null,
          currency: (this.form.feeCurrency || 'GBP').trim().toUpperCase(),
          active: this.form.onlineRegistration
        };
        try {
          await lastValueFrom(this.feeService.upsert(feePayload));
        } catch {
          this.toast.info('Course saved, but the online booking fee could not be saved. Set it from the course edit form.');
        }
      }
      this.saving = false;
      this.closeForm();
      this.loadFees();
      this.toast.success(wasEditing ? 'Course updated successfully.' : 'Course published successfully.');
    } catch (err) {
      this.saving = false;
      const message = (err as any)?.message || 'Save failed. Please try again.';
      this.errorMsg = message;
      this.toast.error(message);
    }
  }

  onDelete(course: Course): void {
    if (!confirm(`Delete course "${course.title}"?`)) return;
    this.courseService.delete(course.id).subscribe({
      next: () => this.toast.success('Course deleted.'),
      error: () => {
        const message = 'Delete failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  toggleFeatured(course: Course): void {
    this.courseService.toggleFeatured(course.id).subscribe({
      next: () => this.toast.success(course.featured ? 'Removed from featured courses.' : 'Added to featured courses.'),
      error: () => {
        const message = 'Update failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  formatDuration(value: string): string {
    return value || '—';
  }

  lockBodyScroll(lock: boolean): void {
    if (lock) {
      document.body.classList.add('no-scroll');
    } else {
      document.body.classList.remove('no-scroll');
    }
  }
}