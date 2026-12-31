import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ContentDataService } from '../../../core/services/content-data.service';
import { WorkshopService } from '../../../core/services/workshop.service';
import { MediaService } from '../../../core/services/media.service';
import { BlogService } from '../../../core/services/blog.service';
import { CourseService } from '../../../core/services/course.service';
import { ToastService } from '../../../core/services/toast.service';
import { SiteContent, FeaturedContent, BlogPost, Course } from '../../../core/models/content.models';
import { Workshop } from '../../../core/models/workshop.model';
import { GalleryMedia } from '../../../core/models/api.models';
import { ImagePicker } from '../../../shared/components/image-picker/image-picker';

@Component({
  selector: 'app-admin-featured',
  imports: [CommonModule, FormsModule, ImagePicker],
  templateUrl: './admin-featured.html',
  styleUrl: './admin-featured.scss'
})
export class AdminFeatured implements OnInit {
  sections = [
    { id: 'training', label: 'Featured Training' },
    { id: 'workshops', label: 'Workshops' },
    { id: 'courses', label: 'Courses' },
    { id: 'media', label: 'Gallery Media' },
    { id: 'blog', label: 'Blog Posts' }
  ];
  activeSection = 'training';

  site: SiteContent | null = null;
  loadingSite = true;
  saving = false;
  savedMsg = '';
  errorMsg = '';

  workshops: Workshop[] = [];
  courses: Course[] = [];
  media: GalleryMedia[] = [];
  posts: BlogPost[] = [];

  private readonly toast = inject(ToastService);

  constructor(
    private readonly content: ContentDataService,
    private readonly workshopService: WorkshopService,
    private readonly courseService: CourseService,
    private readonly mediaService: MediaService,
    private readonly blogService: BlogService
  ) {}

  ngOnInit(): void {
    this.content.getSiteContent().subscribe({
      next: data => {
        this.site = {
          ...data,
          featured: Object.assign(
            { label: '', title: '', author: '', description: '', price: '', image: '', ctaLabel: '', ctaRoute: '' },
            data.featured || {}
          )
        };
        this.loadingSite = false;
      },
      error: () => {
        this.errorMsg = 'Could not load featured training content.';
        this.loadingSite = false;
      }
    });

    this.workshopService.workshops$.subscribe(w => (this.workshops = w));
    this.courseService.courses$.subscribe(c => (this.courses = c));

    this.mediaService.getAll().subscribe({
      next: list => (this.media = list || this.media),
      error: () => (this.media = [])
    });

    this.blogService.getAll().subscribe({
      next: list => (this.posts = list || this.posts),
      error: () => (this.posts = [])
    });
  }

  get featured(): FeaturedContent | null {
    return this.site?.featured || null;
  }

  switchSection(sectionId: string): void {
    this.activeSection = sectionId;
  }

  saveFeatured(): void {
    if (!this.site) return;
    this.saving = true;
    this.savedMsg = '';
    this.errorMsg = '';

    this.content.saveSiteContent(this.site).subscribe({
      next: () => {
        this.saving = false;
        this.savedMsg = 'Featured training published.';
        this.toast.success('Featured training published.');
        setTimeout(() => (this.savedMsg = ''), 4000);
      },
      error: (err: Error) => {
        this.saving = false;
        const message = (err as any)?.message || 'Save failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  toggleWorkshop(workshop: Workshop): void {
    this.workshopService.toggleFeatured(workshop.id).subscribe({
      next: () => this.toast.success(workshop.featured ? 'Removed from featured workshops.' : 'Added to featured workshops.'),
      error: () => {
        const message = 'Update failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  toggleCourse(course: Course): void {
    this.courseService.toggleFeatured(course.id).subscribe({
      next: () => this.toast.success(course.featured ? 'Removed from featured courses.' : 'Added to featured courses.'),
      error: () => {
        const message = 'Update failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  toggleMedia(mediaItem: any): void {
    const updated = { ...mediaItem, isFeatured: !mediaItem.isFeatured };
    this.mediaService.updateMedia(mediaItem.id, updated).subscribe({
      next: updatedItem => {
        const index = this.media.findIndex(m => m.id === updatedItem.id);
        if (index !== -1) this.media[index] = updatedItem;
        this.toast.success(updatedItem.isFeatured ? 'Media added to featured gallery.' : 'Removed from featured gallery.');
      },
      error: () => {
        const message = 'Update failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  isMediaFeatured(item: any): boolean {
    return !!item.isFeatured;
  }

  togglePost(post: BlogPost): void {
    this.blogService.toggleFeatured(post.id).subscribe({
      next: updated => {
        const index = this.posts.findIndex(p => p.id === updated.id);
        if (index !== -1) this.posts[index] = updated;
        this.toast.success(post.featured ? 'Removed from featured posts.' : 'Marked as featured post.');
      },
      error: () => {
        const message = 'Update failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  getMediaTypeLabel(type?: string): string {
    return type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Media';
  }

  formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
}
