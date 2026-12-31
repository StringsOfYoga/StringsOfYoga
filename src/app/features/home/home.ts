import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, NgZone, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { SeoService } from '../../core/services/seo.service';
import { WorkshopService } from '../../core/services/workshop.service';
import { ContentDataService } from '../../core/services/content-data.service';
import { MediaTypeDetector } from '../../core/services/media-type-detector.service';
import { NewsletterService } from '../../core/services/newsletter.service';
import { BlogService } from '../../core/services/blog.service';
import { ResourceService, resourceToContentMedia } from '../../core/services/resource.service';
import { Workshop } from '../../core/models/workshop.model';
import { SiteContent, BlogPost, ContentMedia } from '../../core/models/content.models';
import { cardImageUrl } from '../../core/utils/cloudinary-url';
import { ResourcePlayer } from '../../shared/components/resource-player/resource-player';

interface GalleryTile {
  type: 'audio' | 'video' | 'image';
  title: string;
  category: string;
  url: string;
  poster: string;
}

declare const $: {
  (selector: string): {
    slick: (opts: object) => void;
  };
};

@Component({
  selector: 'app-home',
  imports: [CommonModule, RouterLink, FormsModule, ResourcePlayer],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home implements OnInit, AfterViewInit {
  private readonly zone = inject(NgZone);
  private readonly seo = inject(SeoService);
  private readonly workshopService = inject(WorkshopService);
  private readonly content = inject(ContentDataService);
  private readonly newsletter = inject(NewsletterService);
  private readonly blog = inject(BlogService);
  private readonly resourceService = inject(ResourceService);
  private readonly mediaType = inject(MediaTypeDetector);
  private readonly sanitizer = inject(DomSanitizer);

  @ViewChild('founderVideo') founderVideoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('player') private playerRef?: ResourcePlayer;

  activeTab = 'all-genre';
  tabs = ['all-genre', 'business', 'technology', 'romantic', 'adventure', 'fictional'];
  isMuted = true;
  upcomingWorkshops: Workshop[] = [];
  site?: SiteContent;

  /**
   * Hero media is resolved once per site-content change (never in a template
   * getter) so the iframe/video element is not re-created on every change
   * detection pass.
   */
  heroVideoSrc = '';
  heroEmbed: SafeResourceUrl | null = null;
  heroPoster = 'download1.jpg';
  heroVideoFailed = false;
  private heroAutoplayPending = true;

  audioTiles: GalleryTile[] = [];
  videoTiles: GalleryTile[] = [];
  imageTiles: GalleryTile[] = [];
  latestPosts: BlogPost[] = [];

  newsletterEmail = '';
  newsletterMsg = '';
  newsletterError = '';
  newsletterLoading = false;

  ngOnInit(): void {
    this.seo.setPage({
      title: 'Home',
      description:
        'Welcome to Strings of Yoga—move, breathe, restore, thrive. Yoga Nidra teacher training, meditation & mantra, and wellbeing workshops.'
    });

    this.content.getSiteContent().subscribe(site => {
      this.site = site;
      this.resolveHeroMedia();
    });

    this.loadGallery();
    this.loadLatestPosts();

    this.workshopService.workshops$.subscribe(workshops => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const upcoming = workshops
        .filter(w => w.featured && (w.dateTba || !w.date || new Date(w.date) >= today))
        .sort((a, b) => {
          const aTba = a.dateTba || !a.date;
          const bTba = b.dateTba || !b.date;
          if (aTba && bTba) return 0;
          if (aTba) return 1;
          if (bTba) return -1;
          return new Date(a.date as string).getTime() - new Date(b.date as string).getTime();
        })
        .slice(0, 3);

      this.upcomingWorkshops = upcoming;
    });
  }

  setTab(tab: string): void {
    this.activeTab = tab;
  }

  toggleMute(): void {
    const video = this.founderVideoRef?.nativeElement;
    if (video) {
      video.muted = !video.muted;
      this.isMuted = video.muted;
      // A later "canplay" must not re-mute a choice the user just made.
      this.heroAutoplayPending = false;
    }
  }

  /**
   * The hero file may be a large, non-faststart MP4 (moov atom at the end),
   * so the first play() attempt happens before any data is buffered. Retrying
   * on "canplay" is what actually starts playback.
   */
  onHeroVideoReady(): void {
    const video = this.founderVideoRef?.nativeElement;
    if (!video) return;

    if (this.heroAutoplayPending) {
      video.muted = true;
      this.isMuted = true;
    }

    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt
        .then(() => (this.heroAutoplayPending = false))
        .catch(() => undefined);
    }
  }

  /** A file the browser cannot load falls back to the poster image. */
  onHeroVideoError(): void {
    const video = this.founderVideoRef?.nativeElement;
    console.warn('[hero] background video could not be played', {
      url: this.heroVideoSrc,
      resolved: video?.currentSrc,
      code: video?.error?.code
    });
    this.heroVideoFailed = true;
  }

  /**
   * YouTube/Vimeo links cannot be played by a <video> element, so they are
   * resolved into an embed URL. Anything else is treated as a direct video
   * file. Detection reuses the shared MediaTypeDetector service.
   */
  private resolveHeroMedia(): void {
    const raw = (this.site?.hero?.videoUrl ?? '').trim();
    this.heroPoster = this.site?.hero?.posterImage || 'download1.jpg';
    this.heroVideoFailed = false;
    this.heroAutoplayPending = true;
    this.heroVideoSrc = '';
    this.heroEmbed = null;

    if (!raw) return;

    if (this.mediaType.isYouTubeUrl(raw)) {
      const id = this.mediaType.extractYouTubeId(raw);
      if (id) {
        this.heroEmbed = this.sanitizer.bypassSecurityTrustResourceUrl(
          `https://www.youtube-nocookie.com/embed/${id}` +
            `?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&rel=0&modestbranding=1&playsinline=1`
        );
        return;
      }
    }

    if (this.mediaType.isVimeoUrl(raw)) {
      const id = this.mediaType.extractVimeoId(raw);
      if (id) {
        this.heroEmbed = this.sanitizer.bypassSecurityTrustResourceUrl(
          `https://player.vimeo.com/video/${id}?autoplay=1&muted=1&loop=1&background=1&controls=0`
        );
        return;
      }
    }

    this.heroVideoSrc = raw;
  }

  formatDate(dateStr: string | null | undefined): { month: string; day: string } {
    if (!dateStr) return { month: 'TBA', day: '--' };
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return { month: '', day: '' };
    const month = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
    const day = date.getDate().toString().padStart(2, '0');
    return { month, day };
  }


  formatPostDate(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  subscribeNewsletter(): void {
    const email = this.newsletterEmail.trim();
    if (!email || this.newsletterLoading) return;
    this.newsletterLoading = true;
    this.newsletterMsg = '';
    this.newsletterError = '';
    this.newsletter.subscribe(email).subscribe({
      next: () => {
        this.newsletterMsg = 'Thank you for subscribing — stay tuned for gentle notes.';
        this.newsletterEmail = '';
        this.newsletterLoading = false;
      },
      error: () => {
        this.newsletterError = 'That didn\u2019t work. Please check your email and try again.';
        this.newsletterLoading = false;
      }
    });
  }

  private loadGallery(): void {
    const homeTypes = ['audio', 'video', 'youtube', 'vimeo', 'image'];
    this.resourceService.resources$
      .pipe(
        map(list => {
          const latestFirst = [...list].sort(
            (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
          );

          let selected = latestFirst.filter(r => r.featured && homeTypes.includes(r.type));
          // No featured items yet → show the 5 most recent resources instead.
          if (!selected.length) {
            selected = latestFirst.filter(r => homeTypes.includes(r.type)).slice(0, 5);
          }

          return selected.map(resourceToContentMedia);
        })
      )
      .subscribe(items => {
        const toTile = (m: ContentMedia): GalleryTile => ({
          type: m.type as GalleryTile['type'],
          title: m.title,
          category: m.category || (m.type === 'audio' ? 'Audio' : m.type === 'video' ? 'Video' : 'Image'),
          url: m.url,
          // Card-sized auto-quality poster (playback src stays untouched).
          poster: cardImageUrl(m.thumbnailUrl || m.url) || 'download1.jpg'
        });

        const audio = items.filter(i => i.type === 'audio').map(toTile);
        const videos = items.filter(i => i.type === 'video').map(toTile);
        const images = items.filter(i => i.type === 'image').map(toTile);

        this.audioTiles = audio;
        this.videoTiles = videos;
        this.imageTiles = images;
      });
  }

  private loadLatestPosts(): void {
    this.blog.posts$.subscribe(posts => {
      const featured = posts.filter(p => p.featured && !p.isExternal);
      const rest = posts.filter(p => !p.featured && !p.isExternal);
      this.latestPosts = featured.concat(rest).slice(0, 3);
    });
  }

  ngAfterViewInit(): void {
    $('.product-grid').slick({
      slidesToShow: 4,
      slidesToScroll: 1,
      autoplay: false,
      dots: true,
      arrows: false,
      responsive: [
        { breakpoint: 1400, settings: { slidesToShow: 3, slidesToScroll: 1 } },
        { breakpoint: 999, settings: { slidesToShow: 2, slidesToScroll: 1 } },
        { breakpoint: 660, settings: { slidesToShow: 1, slidesToScroll: 1 } }
      ]
    });
    $('.main-slider').slick({
      slidesToShow: 1,
      slidesToScroll: 1,
      arrows: true,
      prevArrow: '.prev',
      nextArrow: '.next',
      autoplay: true,
      autoplaySpeed: 5000
    });
    this.zone.runOutsideAngular(() => {
      requestAnimationFrame(() => {
        setTimeout(() => {
          this.initLazyLoad();
        }, 200);
      });
      const onPageLoaded = () => {
        this.playFounderVideo();
        window.removeEventListener('load', onPageLoaded);
      };
      if (document.readyState === 'complete') {
        setTimeout(() => this.playFounderVideo(), 500);
      } else {
        window.addEventListener('load', onPageLoaded);
      }
    });
  }

  private playFounderVideo(): void {
    this.onHeroVideoReady();
  }

  openMedia(tile: GalleryTile): void {
    this.playerRef?.open({
      id: tile.url,
      title: tile.title,
      type: tile.type,
      url: tile.url,
      thumbnailUrl: tile.poster,
      category: tile.category
    });
  }

  private initLazyLoad(): void {
    const lazyBackgrounds = document.querySelectorAll<HTMLElement>('.lazy-bg');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target as HTMLElement;
          const bg = el.dataset['bg'];
          if (bg) {
            el.style.backgroundImage = `url('${bg}')`;
            observer.unobserve(el);
          }
        }
      });
    });
    lazyBackgrounds.forEach(bg => observer.observe(bg));
  }
}