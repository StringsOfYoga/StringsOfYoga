import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CourseService } from '../../../core/services/course.service';
import { Course } from '../../../core/models/content.models';
import { ImagePicker } from '../../../shared/components/image-picker/image-picker';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-courses',
  imports: [CommonModule, FormsModule, ImagePicker],
  templateUrl: './admin-courses.html',
  styleUrl: './admin-courses.scss'
})
export class AdminCourses implements OnInit {
  courses: Course[] = [];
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
    featured: false
  };

  private readonly toast = inject(ToastService);

  constructor(private readonly courseService: CourseService) {}

  ngOnInit(): void {
    this.courseService.courses$.subscribe(courses => {
      this.courses = courses;
    });
  }

  openCreateForm(): void {
    this.resetForm();
    this.editingId = null;
    this.showForm = true;
    this.lockBodyScroll(true);
  }

  openEditForm(course: Course): void {
    this.form = {
      title: course.title,
      description: course.description,
      duration: course.duration || '',
      level: course.level || '',
      format: course.format || '',
      image: course.image || '',
      slug: course.slug || '',
      featured: !!course.featured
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
      featured: false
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

  onSubmit(): void {
    if (!this.form.title.trim() || !this.form.slug.trim()) return;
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

    request.subscribe({
      next: () => {
        this.saving = false;
        this.closeForm();
        this.toast.success(this.editingId ? 'Course updated successfully.' : 'Course published successfully.');
      },
      error: (err: Error) => {
        this.saving = false;
        const message = (err as any)?.message || 'Save failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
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