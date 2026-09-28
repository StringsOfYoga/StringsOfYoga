import { Component, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ContentMedia } from '../../../core/models/content.models';

@Component({
  selector: 'app-resource-player',
  imports: [],
  templateUrl: './resource-player.html',
  styleUrl: './resource-player.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ResourcePlayer {
  @Output() close = new EventEmitter<void>();

  media: ContentMedia | null = null;

  constructor(private sanitizer: DomSanitizer) {}

  open(item: ContentMedia | null): void {
    this.media = item;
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

  embedUrl(): SafeResourceUrl {
    const url = (this.media?.url ?? '').trim();

    let id = '';
    const youtuBe = url.match(/(?:youtu\.be\/)([\w-]{6,})/);
    const youTube = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
    const vimeo = url.match(/(?:vimeo\.com\/)([\w-]{6,})/);

    if (youtuBe || youTube) {
      id = (youtuBe?.[1] ?? youTube?.[1] ?? '');
      return this.sanitizer.bypassSecurityTrustResourceUrl(
        `https://www.youtube.com/embed/${id}?rel=0`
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

  posterUrl(): string {
    return this.media?.thumbnailUrl || this.media?.url || 'download1.jpg';
  }

  onClose(): void {
    this.media = null;
    this.close.emit();
  }
}