import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, lastValueFrom, Subscription } from 'rxjs';
import { BlogService } from '../../../core/services/blog.service';
import { BlogPost } from '../../../core/models/content.models';
import { CloudinaryUploadService } from '../../../core/services/cloudinary-upload.service';
import { RichTextEditor } from '../../../shared/components/rich-text-editor/rich-text-editor';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-blog',
  imports: [CommonModule, FormsModule, RichTextEditor],
  templateUrl: './admin-blog.html',
  styleUrl: './admin-blog.scss'
})
export class AdminBlog implements OnInit {
  posts: BlogPost[] = [];
  loading = true;
  showForm = false;
  editingId: string | null = null;
  submitting = false;
  imageUploading = false;
  savingError = '';

  selectedCoverFile: File | null = null;
  coverPreview = '';
  autoSlugDirty = false;

  form = {
    title: '',
    slug: '',
    excerpt: '',
    category: '',
    author: '',
    date: '',
    coverImage: '',
    coverImagePublicId: '',
    body: '',
    isExternal: false,
    externalUrl: '',
    videoUrl: '',
    featured: false
  };

  private sub?: Subscription;
  private readonly toast = inject(ToastService);

  constructor(private blogService: BlogService, private cloudinary: CloudinaryUploadService) {}

  ngOnInit(): void {
    this.sub = this.blogService.posts$.subscribe(posts => {
      this.posts = posts ?? [];
      this.loading = false;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  openCreateForm(): void {
    this.resetForm();
    this.editingId = null;
    this.autoSlugDirty = false;
    this.showForm = true;
    this.lockBodyScroll(true);
  }

  openEditForm(post: BlogPost): void {
    this.form = {
      title: post.title ?? '',
      slug: post.slug ?? '',
      excerpt: post.excerpt ?? '',
      category: post.category ?? '',
      author: post.author ?? '',
      date: (post.date ?? '').slice(0, 10),
      coverImage: post.image ?? '',
      coverImagePublicId: (post as any).coverImagePublicId ?? '',
      body: post.body ?? '',
      isExternal: !!post.isExternal,
      externalUrl: post.externalUrl ?? '',
      videoUrl: (post as any).videoUrl ?? '',
      featured: !!(post as any).featured
    };
    this.editingId = post.id;
    this.autoSlugDirty = true;
    this.selectedCoverFile = null;
    this.coverPreview = post.image ?? '';
    this.savingError = '';
    this.showForm = true;
    this.lockBodyScroll(true);
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.resetForm();
    this.lockBodyScroll(false);
  }

  onTitleChange(title: string): void {
    if (this.autoSlugDirty) return;
    this.form.slug = this.slugify(title);
  }

  slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-_]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  onCoverSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.selectedCoverFile = file;
    const reader = new FileReader();
    reader.onload = e => (this.coverPreview = e.target?.result as string);
    reader.readAsDataURL(file);
  }

  onCoverRemoved(): void {
    this.selectedCoverFile = null;
    this.coverPreview = '';
    this.form.coverImage = '';
    this.form.coverImagePublicId = '';
  }

  async onSubmit(): Promise<void> {
    if (!this.form.title || this.submitting) return;

    if (this.form.isExternal && !this.form.externalUrl) {
      this.savingError = 'External posts need a target URL.';
      return;
    }

    this.submitting = true;
    this.savingError = '';

    if (this.selectedCoverFile) {
      try {
        const result = await lastValueFrom(
          this.cloudinary.uploadFile(this.selectedCoverFile, 'soy/blog')
        );
        this.form.coverImage = result.secure_url;
        this.form.coverImagePublicId = result.public_id;
      } catch {
        this.submitting = false;
        this.savingError = 'Cover image upload failed. Please try again.';
        return;
      }
    }

    const payload: Partial<BlogPost> = {
      title: this.form.title,
      slug: this.form.slug || this.slugify(this.form.title),
      excerpt: this.form.excerpt,
      category: this.form.category,
      author: this.form.author,
      date: this.form.date ? new Date(this.form.date + 'T00:00:00').toISOString() : undefined,
      image: this.form.coverImage,
      coverImagePublicId: this.form.coverImagePublicId,
      body: this.form.body,
      isExternal: this.form.isExternal,
      externalUrl: this.form.isExternal ? this.form.externalUrl : '',
      videoUrl: this.form.videoUrl,
      featured: this.form.featured
    };

    const request$ = this.editingId
      ? this.blogService.update(this.editingId, payload)
      : this.blogService.create(payload);

    request$
      .pipe(finalize(() => (this.submitting = false)))
      .subscribe({
        next: () => {
          this.closeForm();
          this.toast.success(this.editingId ? 'Post updated successfully.' : 'Post published successfully.');
        },
        error: () => {
          const message = 'Failed to save post. Please try again.';
          this.savingError = message;
          this.toast.error(message);
        }
      });
  }

  onDelete(post: BlogPost): void {
    if (!confirm(`Delete "${post.title}"?`)) return;
    this.blogService.delete(post.id).subscribe({
      next: () => this.toast.success('Post deleted.'),
      error: () => this.toast.error('Failed to delete post.')
    });
  }

  toggleFeatured(post: BlogPost): void {
    this.blogService.toggleFeatured(post.id).subscribe({
      next: () => this.toast.success(post.featured ? 'Removed from featured.' : 'Marked as featured.'),
      error: () => this.toast.error('Update failed. Please try again.')
    });
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  onImageUploading(active: boolean): void {
    this.imageUploading = active;
  }

  lockBodyScroll(lock: boolean): void {
    if (lock) {
      document.body.classList.add('no-scroll');
    } else {
      document.body.classList.remove('no-scroll');
    }
  }

  private resetForm(): void {
    this.form = {
      title: '',
      slug: '',
      excerpt: '',
      category: '',
      author: '',
      date: new Date().toISOString().slice(0, 10),
      coverImage: '',
      coverImagePublicId: '',
      body: '',
      isExternal: false,
      externalUrl: '',
      videoUrl: '',
      featured: false
    };
    this.selectedCoverFile = null;
    this.coverPreview = '';
    this.savingError = '';
    this.imageUploading = false;
  }
}