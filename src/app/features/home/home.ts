import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, NgZone, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { combineLatest, map } from 'rxjs';
import GLightbox from 'glightbox';
import { SeoService } from '../../core/services/seo.service';
import { WorkshopService } from '../../core/services/workshop.service';
import { ContentDataService } from '../../core/services/content-data.service';
import { ContentRepositoryService } from '../../core/services/content-repository.service';
import { NewsletterService } from '../../core/services/newsletter.service';
import { BlogService } from '../../core/services/blog.service';
import { ResourceService, resourceToContentMedia } from '../../core/services/resource.service';
import { Workshop } from '../../core/models/workshop.model';
import { SiteContent, BlogPost, ContentMedia } from '../../core/models/content.models';

interface GalleryTile {
  type: 'audio' | 'video' | 'image';
  title: string;
  category: string;
  url: string;
  poster: string;
}

const FALLBACK_GALLERY = [
  { type: 'audio', title: 'Guided Yoga Nidra', category: 'Audio', url: '/assets/audio/yoga-nidra.mp3', poster: 'download4.jpg' },
  { type: 'video', title: 'Guided Yoga Nidra for Sleep', category: 'Video', url: 'https://www.youtube.com/watch?v=VFJwKU-o5dE', poster: 'download2.jpg' },
  { type: 'video', title: '30-Minute Yoga Nidra', category: 'Video', url: 'https://www.youtube.com/watch?v=inpok4MKVLM', poster: 'download3.jpg' },
  { type: 'video', title: 'Rest & Reset', category: 'Video', url: 'videos/yoga-nidra.mp4', poster: 'download5.jpg' },
  { type: 'image', title: 'Yoga Nidra - Deep Rest', category: 'Image', url: 'download1.jpg', poster: 'download1.jpg' }
] as GalleryTile[];

declare const $: {
  (selector: string): {
    slick: (opts: object) => void;
  };
};

@Component({
  selector: 'app-home',
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home implements OnInit, AfterViewInit {
  private readonly zone = inject(NgZone);
  private readonly seo = inject(SeoService);
  private readonly workshopService = inject(WorkshopService);
  private readonly content = inject(ContentDataService);
  private readonly repo = inject(ContentRepositoryService);
  private readonly newsletter = inject(NewsletterService);
  private readonly blog = inject(BlogService);
  private readonly resourceService = inject(ResourceService);
  private lightbox: ReturnType<typeof GLightbox> | null = null;

  @ViewChild('founderVideo') founderVideoRef!: ElementRef<HTMLVideoElement>;

  activeTab = 'all-genre';
  tabs = ['all-genre', 'business', 'technology', 'romantic', 'adventure', 'fictional'];
  isMuted = true;
  upcomingWorkshops: Workshop[] = [];
  site?: SiteContent;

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

    this.content.getSiteContent().subscribe(site => (this.site = site));

    this.loadGallery();
    this.loadLatestPosts();

    this.workshopService.workshops$.subscribe(workshops => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const upcoming = workshops
        .filter(w => w.featured && w.date)
        .filter(w => {
          if (!w.date) return false;
          const workshopDate = new Date(w.date);
          return workshopDate >= today;
        })
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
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
    }
  }

  formatDate(dateStr: string): { month: string; day: string } {
    if (!dateStr) return { month: '', day: '' };
    const date = new Date(dateStr);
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
    combineLatest([
      this.repo.getFeaturedMedia(),
      this.resourceService.resources$.pipe(
        map(list =>
          list
            .filter(r => r.featured && homeTypes.includes(r.type))
            .map(resourceToContentMedia)
        )
      )
    ]).subscribe(([mediaItems, resourceItems]) => {
      const items = [...mediaItems, ...resourceItems];
      const toTile = (m: ContentMedia): GalleryTile => ({
        type: m.type as GalleryTile['type'],
        title: m.title,
        category: m.category || (m.type === 'audio' ? 'Audio' : m.type === 'video' ? 'Video' : 'Image'),
        url: m.url,
        poster: m.thumbnailUrl || m.url || 'download1.jpg'
      });

      const audio = items.filter(i => i.type === 'audio').map(toTile);
      const videos = items.filter(i => i.type === 'video').map(toTile);
      const images = items.filter(i => i.type === 'image').map(toTile);

      this.audioTiles = audio.length ? audio : FALLBACK_GALLERY.filter(t => t.type === 'audio');
      this.videoTiles = videos.length ? videos : FALLBACK_GALLERY.filter(t => t.type === 'video');
      this.imageTiles = images.length ? images : FALLBACK_GALLERY.filter(t => t.type === 'image');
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
          this.initLightbox();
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
    const video = this.founderVideoRef?.nativeElement;
    if (video) {
      video.muted = true;
      video.play().catch(() => {
        video.muted = true;
        video.play();
      });
    }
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