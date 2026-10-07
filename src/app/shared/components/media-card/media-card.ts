import { Component, Input, Output, EventEmitter } from '@angular/core';
import { ContentMedia } from '../../../core/models/content.models';
import { cardImageUrl, isCloudinaryUrl } from '../../../core/utils/cloudinary-url';

@Component({
  selector: 'app-media-card',
  imports: [],
  templateUrl: './media-card.html',
  styleUrl: './media-card.scss'
})
export class MediaCard {
  @Input({ required: true }) media!: ContentMedia;
  @Output() openPdf = new EventEmitter<ContentMedia>();
  @Output() openMedia = new EventEmitter<ContentMedia>();

  /**
   * Only an image resource may fall back to its own file for the poster —
   * pointing an <img>/background at an .mp3/.pdf would render a broken tile.
   */
  private get posterSource(): string {
    const explicit = this.media.thumbnailUrl;
    if (explicit) return explicit;
    if (this.media.type === 'image' && isCloudinaryUrl(this.media.url)) return this.media.url;
    return '';
  }

  hasThumbnail(): boolean {
    return !!this.posterSource;
  }

  /** Card-sized, auto-quality/auto-format delivery URL. */
  thumbUrl(): string {
    return cardImageUrl(this.posterSource);
  }

  thumbBackground(): string {
    const url = this.thumbUrl();
    return url ? `url('${url}')` : 'none';
  }

  isExternalVideo(): boolean {
    return (
      this.media.type === 'video' &&
      (this.media.url.includes('youtube') ||
        this.media.url.includes('youtu.be') ||
        this.media.url.includes('vimeo'))
    );
  }

  // Emits event to open the PDF viewer modal
  onPdfClick(): void {
    this.openPdf.emit(this.media);
  }

  // Emits event to open the media player modal
  onPlayClick(): void {
    this.openMedia.emit(this.media);
  }
}