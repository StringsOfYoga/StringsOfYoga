import { AfterViewInit, Component, NgZone, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, finalize } from 'rxjs';
import { PageHero } from '../../shared/components/page-hero/page-hero';
import { MediaCard } from '../../shared/components/media-card/media-card';
import { ContentRepositoryService } from '../../core/services/content-repository.service';
import { ResourceService, resourceToContentMedia } from '../../core/services/resource.service';
import { SeoService } from '../../core/services/seo.service';
import { ContentCollection, ContentMedia } from '../../core/models/content.models';
import { Resource } from '../../core/models/resource.model';
import GLightbox from 'glightbox';
import { PdfViewer } from '../../shared/components/pdf-viewer/pdf-viewer';
import { ResourcePlayer } from '../../shared/components/resource-player/resource-player';

// Renders the resource library page with search, filters, and media items
@Component({
  selector: 'app-resources',
  imports: [PageHero, MediaCard, PdfViewer, ResourcePlayer, FormsModule],
  templateUrl: './resources.html',
  styleUrl: './resources.scss'
})
export class Resources implements OnInit, AfterViewInit {
  private readonly repo = inject(ContentRepositoryService);
  private readonly resourceService = inject(ResourceService);
  private readonly seo = inject(SeoService);
  private readonly zone = inject(NgZone);
  private lightbox: ReturnType<typeof GLightbox> | null = null;

  private galleryCollections: ContentCollection[] = [];
  private tagCollections: ContentCollection[] = [];

  mediaItems: ContentMedia[] = [];
  searchTerm = '';
  typeFilter = 'all';
  selectedCollectionId = '';
  loading = true;
  loadError = '';

  pdfViewer = {
    isOpen: false,
    url: '',
    title: ''
  };

  @ViewChild('player') private playerRef?: ResourcePlayer;

  readonly typeFilters = [
    { id: 'all', label: 'All' },
    { id: 'audio', label: 'Audio' },
    { id: 'video', label: 'Video' },
    { id: 'pdf', label: 'PDF' },
    { id: 'image', label: 'Images' }
  ];

  get collections(): ContentCollection[] {
    return [...this.galleryCollections, ...this.tagCollections];
  }

  ngOnInit(): void {
    this.seo.setPage({
      title: 'Resource Library',
      description:
        'Browse meditation audio, videos, PDF guides, and calming imagery—organized in gentle collections.'
    });
    this.loadCollections();
    this.loadMedia();
  }

  private loadCollections(): void {
    this.repo.getFeaturedCollections().subscribe({
      next: c => {
        this.galleryCollections = c;
        this.rebuildTagCollections();
      },
      error: () => {
        this.galleryCollections = [];
        this.rebuildTagCollections();
      }
    });

    this.resourceService.resources$.subscribe(() => this.rebuildTagCollections());
  }

  private rebuildTagCollections(): void {
    const tags = new Set<string>();
    this.resourceService.getFeaturedResources().forEach(r =>
      (r.tags || []).forEach(t => t.trim() && tags.add(t.trim()))
    );
    this.tagCollections = [...tags].slice(0, 6).map(t => ({
      id: `tag:${t}`,
      name: t
        .replace(/-|_/g, ' ')
        .replace(/\b\w/g, c => c.toUpperCase()),
      isFeatured: true
    }));
  }

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      setTimeout(() => this.initLightbox(), 100);
    });
  }

  loadMedia(): void {
    this.loading = true;
    this.loadError = '';
    const tagId = this.selectedCollectionId.startsWith('tag:')
      ? this.selectedCollectionId.slice(4)
      : '';

    const media$ = tagId
      ? of([] as ContentMedia[])
      : this.selectedCollectionId
        ? this.repo.getMediaByCollection(this.selectedCollectionId)
        : this.repo.searchMedia(this.searchTerm, this.typeFilter);

    const skipResources = !tagId && !!this.selectedCollectionId;
    const resources$ = skipResources
      ? of([] as ContentMedia[])
      : of(this.filterResources(tagId));

    forkJoin([media$, resources$])
      .pipe(
        finalize(() => {
          this.loading = false;
        })
      )
      .subscribe({
        next: ([media, res]) => {
          this.mediaItems = [...media, ...res];
          this.zone.runOutsideAngular(() => setTimeout(() => this.initLightbox(), 50));
        },
        error: () => {
          this.mediaItems = [];
          this.loadError = 'Unable to load resources. Please refresh the page.';
        }
      });
  }

  private filterResources(tag: string): ContentMedia[] {
    const q = this.searchTerm.trim().toLowerCase();
    const type = this.typeFilter;

    return this.resourceService
      .getResources()
      .filter((r: Resource) => {
        if (tag && !(r.tags || []).includes(tag)) return false;
        if (type !== 'all' && this.resourceTypeBucket(r.type) !== type) return false;
        if (
          q &&
          !(r.title || '').toLowerCase().includes(q) &&
          !(r.description || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map(resourceToContentMedia);
  }

  private resourceTypeBucket(type: string | undefined): string {
    switch (type) {
      case 'audio': return 'audio';
      case 'video':
      case 'youtube':
      case 'vimeo': return 'video';
      case 'pdf':
      case 'document': return 'pdf';
      case 'image': return 'image';
      default: return 'video';
    }
  }

  selectCollection(id: string): void {
    this.selectedCollectionId = this.selectedCollectionId === id ? '' : id;
    this.loadMedia();
  }

  onSearch(): void {
    this.loadMedia();
  }

  setTypeFilter(type: string): void {
    this.typeFilter = type;
    this.loadMedia();
  }

  onOpenPdf(media: ContentMedia): void {
    this.pdfViewer = {
      isOpen: true,
      url: media.url,
      title: media.title
    };
  }

  onClosePdf(): void {
    this.pdfViewer.isOpen = false;
  }

  onOpenMedia(media: ContentMedia): void {
    this.playerRef?.open(media);
  }

  private initLightbox(): void {
    this.lightbox?.destroy();
    this.lightbox = GLightbox({
      selector: '.glightbox',
      touchNavigation: true,
      loop: true,
      autoplayVideos: true
    });
  }
}
