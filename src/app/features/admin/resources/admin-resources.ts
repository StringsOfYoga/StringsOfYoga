import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ResourceService } from '../../../core/services/resource.service';
import { Resource } from '../../../core/models/resource.model';
import { MediaUploader } from '../../../shared/components/media-uploader/media-uploader';
import { ImagePicker } from '../../../shared/components/image-picker/image-picker';
import { MediaFile, MediaType } from '../../../core/models/media.model';
import { ToastService } from '../../../core/services/toast.service';
import { CARD_IMAGE_WIDTH, cardImageUrl, isCloudinaryUrl, placeholderFor } from '../../../core/utils/cloudinary-url';

@Component({
  selector: 'app-admin-resources',
  imports: [CommonModule, FormsModule, MediaUploader, ImagePicker],
  templateUrl: './admin-resources.html',
  styleUrl: './admin-resources.scss'
})
export class AdminResources implements OnInit {
  resources: Resource[] = [];
  showForm = false;
  editingId: string | null = null;
  saving = false;
  viewMode: 'grid' | 'list' = 'grid';
  filterType: string = 'all';

  /** Thumbnails are card-sized (~360x180 rendered) so never store more than this. */
  readonly thumbMaxWidth = CARD_IMAGE_WIDTH;
  readonly thumbMaxHeight = Math.round((CARD_IMAGE_WIDTH * 180) / 360);

  form = {
    title: '',
    description: '',
    type: 'image' as Resource['type'],
    mediaUrl: '',
    thumbnailUrl: '',
    publicId: '',
    thumbnailPublicId: '',
    tags: '',
    featured: false
  };

  uploadedMedia: MediaFile[] = [];
  /** Set once the admin picks a thumbnail so a later file upload cannot overwrite it. */
  private thumbnailChosenManually = false;

  private readonly toast = inject(ToastService);

  constructor(private resourceService: ResourceService) {}

  ngOnInit(): void {
    this.resourceService.resources$.subscribe(resources => {
      this.resources = resources;
    });
  }

  get filteredResources(): Resource[] {
    if (this.filterType === 'all') return this.resources;
    return this.resources.filter(r => r.type === this.filterType);
  }

  get resourceTypes(): { value: string; label: string }[] {
    return [
      { value: 'all', label: 'All' },
      { value: 'image', label: 'Images' },
      { value: 'video', label: 'Videos' },
      { value: 'audio', label: 'Audio' },
      { value: 'pdf', label: 'PDFs' },
      { value: 'youtube', label: 'YouTube' },
      { value: 'vimeo', label: 'Vimeo' }
    ];
  }

  openCreateForm(): void {
    this.resetForm();
    this.showForm = true;
    this.editingId = null;
    this.lockBodyScroll(true);
  }

  openEditForm(resource: Resource): void {
    this.form = {
      title: resource.title,
      description: resource.description,
      type: resource.type,
      mediaUrl: resource.mediaUrl,
      thumbnailUrl: resource.thumbnailUrl || '',
      publicId: resource.publicId || '',
      thumbnailPublicId: resource.thumbnailPublicId || '',
      tags: resource.tags.join(', '),
      featured: resource.featured
    };
    this.thumbnailChosenManually = false;
    this.uploadedMedia = [];
    this.editingId = resource.id;
    this.showForm = true;
    this.lockBodyScroll(true);
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.resetForm();
    this.lockBodyScroll(false);
  }

  resetForm(): void {
    this.form = {
      title: '',
      description: '',
      type: 'image',
      mediaUrl: '',
      thumbnailUrl: '',
      publicId: '',
      thumbnailPublicId: '',
      tags: '',
      featured: false
    };
    this.uploadedMedia = [];
    this.thumbnailChosenManually = false;
  }

  /** Called by the thumbnail picker (two-way bound via the form object). */
  onThumbnailChange(url: string): void {
    this.form.thumbnailUrl = url;
    this.thumbnailChosenManually = true;
  }

  onThumbnailPublicIdChange(publicId: string): void {
    this.form.thumbnailPublicId = publicId;
  }

  onSubmit(): void {
    if (!this.form.title) return;
    this.saving = true;

    const tags = this.form.tags
      .split(',')
      .map(t => t.trim())
      .filter(t => t);

    const resourceData = {
      title: this.form.title,
      description: this.form.description,
      type: this.form.type,
      mediaUrl: this.form.mediaUrl,
      thumbnailUrl: this.form.thumbnailUrl || undefined,
      publicId: this.form.publicId || undefined,
      thumbnailPublicId: this.form.thumbnailPublicId || undefined,
      tags,
      featured: this.form.featured
    };

    if (this.editingId) {
      this.resourceService.updateResource(this.editingId, resourceData).subscribe({
        next: () => {
          this.saving = false;
          this.closeForm();
          this.toast.success('Resource updated successfully.');
        },
        error: () => {
          this.saving = false;
          this.closeForm();
          this.toast.error('Failed to save resource. Please try again.');
        }
      });
    } else {
      this.resourceService.addResource(resourceData).subscribe({
        next: () => {
          this.saving = false;
          this.closeForm();
          this.toast.success('Resource uploaded successfully.');
        },
        error: () => {
          this.saving = false;
          this.closeForm();
          this.toast.error('Failed to save resource. Please try again.');
        }
      });
    }
  }

  onDelete(resource: Resource): void {
    if (confirm(`Delete "${resource.title}"?`)) {
      this.resourceService.deleteResource(resource.id).subscribe({
        next: () => this.toast.success('Resource deleted.'),
        error: () => this.toast.error('Failed to delete resource.')
      });
    }
  }

onMediaUploaded(files: MediaFile[]): void {
    this.uploadedMedia = [...this.uploadedMedia, ...files];

    if (files.length > 0) {
      const file = files[0];
      this.form.mediaUrl = file.cloudinaryUrl || file.url || '';
      this.form.publicId = file.publicId || '';

      if (file.type === 'youtube') {
        this.form.type = 'youtube';
      } else if (file.type === 'vimeo') {
        this.form.type = 'vimeo';
      } else if (file.type === 'video') {
        this.form.type = 'video';
      } else if (file.type === 'audio') {
        this.form.type = 'audio';
      } else if (file.type === 'pdf') {
        this.form.type = 'pdf';
      } else if (file.type === 'image') {
        this.form.type = 'image';
      }

      // An image resource is its own thumbnail, unless the admin already picked one.
      const derivedThumb = file.cloudinaryUrl || file.url || '';
      if (!this.thumbnailChosenManually && file.type === 'image' && derivedThumb) {
        this.form.thumbnailUrl = derivedThumb;
        this.form.thumbnailPublicId = file.publicId || '';
      } else if (!this.thumbnailChosenManually && file.thumbnail && !this.form.thumbnailUrl) {
        // YouTube/Vimeo links ship a poster frame.
        this.form.thumbnailUrl = file.thumbnail;
      }
    }
  }

onMediaRemoved(id: string): void {
    this.uploadedMedia = this.uploadedMedia.filter(f => f.id !== id);
    if (!this.uploadedMedia.length) {
      // The thumbnail is a separate asset and survives removing the main file.
      this.form.mediaUrl = '';
      this.form.publicId = '';
    }
  }

  /** Card image source: an explicit thumbnail, or the file itself for images only. */
  thumbnailSource(resource: Resource): string {
    if (resource.thumbnailUrl) return resource.thumbnailUrl;
    if (resource.type === 'image' && isCloudinaryUrl(resource.mediaUrl)) return resource.mediaUrl;
    return '';
  }

  hasThumbnail(resource: Resource): boolean {
    return !!this.thumbnailSource(resource);
  }

  /** Card-sized, auto-quality delivery URL. */
  thumbnailDisplayUrl(resource: Resource): string {
    return cardImageUrl(this.thumbnailSource(resource));
  }

  thumbnailBackground(resource: Resource): string {
    const url = this.thumbnailDisplayUrl(resource);
    return url ? `url('${url}')` : 'none';
  }

  placeholderType(resource: Resource): string {
    return placeholderFor(resource.type, resource.tags?.[0]);
  }

  toggleFeatured(resource: Resource): void {
    this.resourceService.toggleFeatured(resource.id).subscribe({
      next: () => this.toast.success(resource.featured ? 'Removed from featured gallery.' : 'Added to featured gallery.'),
      error: () => this.toast.error('Update failed. Please try again.')
    });
  }

  getTypeIcon(type: string): string {
    const icons: Record<string, string> = {
      'image': 'image',
      'video': 'play',
      'audio': 'music',
      'pdf': 'file',
      'document': 'file-text',
      'youtube': 'youtube',
      'vimeo': 'video',
      'external': 'link'
    };
    return icons[type] || 'file';
  }

  getTypeLabel(type: string | undefined): string {
    if (!type) return 'Resource';
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  lockBodyScroll(lock: boolean): void {
    if (lock) {
      document.body.classList.add('no-scroll');
    } else {
      document.body.classList.remove('no-scroll');
    }
  }
}
