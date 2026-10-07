import { Component, Output, EventEmitter, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ContentMedia } from '../../../core/models/content.models';
import { cardImageUrl } from '../../../core/utils/cloudinary-url';

@Component({
  selector: 'app-resource-player',
  imports: [],
  templateUrl: './resource-player.html',
  styleUrl: './resource-player.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ResourcePlayer {
  @Output() close = new EventEmitter<void>();

  /** Set when the browser refuses to decode the file (missing URL, unsupported codec). */
  playbackError = '';

  media: ContentMedia | null = null;

  private readonly cdr = inject(ChangeDetectorRef);

  constructor(private sanitizer: DomSanitizer) {}

  /**
   * The modal is opened imperatively from the parent template (no input binding)
   * and this component is OnPush, so change detection must be requested explicitly —
   * otherwise the modal never renders and audio/video look unplayable.
   */
  open(item: ContentMedia | null): void {
    this.playbackError = '';
    this.media = item;
    this.cdr.markForCheck();
  }

  isAudio(): boolean {
    return this.media?.type === 'audio';
  }

  isExternalVideo(): boolean {
    const url = this.media?.url ?? '';
    return /youtube\.com|youtu\.be|vimeo\.com/i.test(url);
  }

  isDirectVideo(): boolean {
    return this.media?.type === 'video' && !this.isExternalVideo();
  }

  /** True when the file cannot be played inline and should be opened/downloaded. */
  isUnsupported(): boolean {
    return !!this.playbackError;
  }

  embedUrl(): SafeResourceUrl {
    const url = (this.media?.url ?? '').trim();

    let id = '';
    const youtuBe = url.match(/(?:youtu\.be\/)([\w-]{6,})/);
    const youTube = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
    const vimeo = url.match(/(?:vimeo\.com\/)([\w-]{6,})/);

    if (youtuBe || youTube) {
      id = (youtuBe?.[1] ?? youTube?.[1] ?? '');
      return this.sanitizer.bypassSecurityTrustResourceUrl(
        `https://www.youtube-nocookie.com/embed/${id}?rel=0`
      );
    }
    if (vimeo) {
      id = vimeo[1];
      return this.sanitizer.bypassSecurityTrustResourceUrl(
        `https://player.vimeo.com/video/${id}`
      );
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  /** Card-sized delivery URL so posters are not full-resolution assets. */
  posterUrl(): string {
    return cardImageUrl(this.media?.thumbnailUrl || this.media?.url) || 'download1.jpg';
  }

  onPlaybackError(): void {
    this.playbackError =
      'This file could not be played in the browser. It may be unavailable or in an unsupported format.';
    this.cdr.markForCheck();
  }

  onClose(): void {
    this.media = null;
    this.playbackError = '';
    this.cdr.markForCheck();
    this.close.emit();
  }
}