import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { SiteContent, Testimonial } from '../models/content.models';
import { environment } from '../../../environments/environment';
import { extractData, toCamelCase } from './api-response.helper';

@Injectable({ providedIn: 'root' })
export class ContentDataService {
  private readonly base = '/assets/data';
  private readonly apiBase = `${environment.apiUrl}/site-content`;
  private siteContent$?: Observable<SiteContent>;

  constructor(private readonly http: HttpClient) {}

  /** Site-wide content (logo, hero, philosophy, about, featured, testimonials, footer). */
  getSiteContent(): Observable<SiteContent> {
    if (!this.siteContent$) {
      this.siteContent$ = this.http.get(this.apiBase).pipe(
        extractData<SiteContent>(),
        map(site => mergeSiteContent(toCamelCase<SiteContent>(site))),
        shareReplay(1),
        catchError(() => of(defaultSiteContent()))
      );
    }
    return this.siteContent$;
  }

  /** Admin save for the site-wide content document. */
  saveSiteContent(content: SiteContent): Observable<SiteContent> {
    return this.http.put(this.apiBase, content).pipe(
      extractData<SiteContent>(),
      map(saved => mergeSiteContent(toCamelCase<SiteContent>(saved))),
      tap(saved => {
        this.siteContent$ = of(saved);
      })
    );
  }

  getCourses(): Observable<import('../models/content.models').Course[]> {
    return this.http.get(`${environment.apiUrl}/courses`).pipe(
      extractData<import('../models/content.models').Course[]>(),
      map(toCamelCase<import('../models/content.models').Course[]>),
      catchError(() =>
        this.http.get<import('../models/content.models').Course[]>(`${this.base}/courses.json`).pipe(
          catchError(() => of([]))
        )
      )
    );
  }

  getWorkshops(): Observable<import('../models/content.models').Workshop[]> {
    return this.http.get<import('../models/content.models').Workshop[]>(`${this.base}/workshops.json`).pipe(
      catchError(() => of([]))
    );
  }

  /** Testimonials are managed as part of the site content document. */
  getTestimonials(): Observable<Testimonial[]> {
    return this.getSiteContent().pipe(
      map(site => {
        const list = site.testimonials?.length ? site.testimonials : defaultSiteContent().testimonials;
        return (list ?? []) as Testimonial[];
      })
    );
  }

  getBlogPosts(): Observable<import('../models/content.models').BlogPost[]> {
    return this.http.get<import('../models/content.models').BlogPost[]>(`${this.base}/blog-posts.json`).pipe(
      catchError(() => of([]))
    );
  }

  getBlogPostBySlug(slug: string): Observable<import('../models/content.models').BlogPost | undefined> {
    return this.getBlogPosts().pipe(
      map(posts => posts.find(p => p.slug === slug))
    );
  }
}

/** Fallback content identical to the seeded API document, so the site never renders empty. */
export function defaultSiteContent(): SiteContent {
  return {
    brand: {
      name: 'Strings of Yoga',
      slogan: 'Move • Breathe • Restore • Thrive',
      mission: 'To make yoga accessible to everyone through practical tools that support physical health, mental wellbeing, resilience, relaxation, and personal growth.',
      vision:
        'To create a welcoming and supportive space where people can reconnect with themselves and discover practices that nurture health, balance, and inner wellbeing.',
      email: 'info.stringsofyoga@gmail.com',
      phone: ''
    },
    hero: {
      title: 'Welcome to Strings of Yoga',
      subtitle:
        'At Strings of Yoga, we believe yoga is more than physical movement. It is a journey of awareness, wellbeing and coming home to yourself. Our mission is to make yoga accessible to everyone through practical tools that support physical health, mental wellbeing, resilience, relaxation, and personal growth.',
      videoUrl: '/assets/video/founder-intro.mp4',
      posterImage: 'download1.jpg',
      primaryCta: { label: 'Begin Practice', route: '/resources' },
      secondaryCta: { label: 'Meet Renu', route: '/about' }
    },
    philosophy: {
      label: 'Our Philosophy',
      quote: 'Yoga is not just what happens on the mat. It is something we live.',
      text:
        'Whether you are looking to build strength, reduce stress, improve flexibility, support your mental health, prepare for pregnancy, or simply reconnect with yourself, there is a place for you here. Move · Breathe · Restore · Thrive.'
    },
    about: {
      headline: 'Meet Renu — a journey of coming home to yourself.',
      story:
        'For Renu, yoga is a sanctuary and ultimately a journey of coming home to yourself. Born and raised in India, Renu has been teaching yoga in the UK since 2009. Her early inspiration came from her primary school principal, who continued practising yoga well into his eighties, demonstrating the lifelong benefits of movement, discipline, and self-care. She draws inspiration from her family, particularly her father, a civil servant with a deep interest in homeopathy, natural healing, and holistic wellbeing, as well as her sister, a highly respected Ayurvedic doctor, and her brother-in-law, a renowned physician. Alongside her yoga journey, Renu has worked in the corporate sector for many years, giving her a deep understanding of the pressures and challenges of modern life. This unique combination of corporate experience and yogic wisdom allows her to offer practical tools that support both personal and professional wellbeing.',
      philosophy:
        "Renu holds a master's degree in yoga therapy and specialises in Prenatal Yoga. She has trained with respected teachers in the UK and continues to deepen her knowledge through ongoing study and practice. She has a special interest in the mystical dimensions of yoga, including Yoga Nidra, Meditation, Mantra, yogic philosophy, and the lives and teachings of great yogic masters and mystics. A lifelong student of yoga, Renu believes yoga is far more than physical exercise — it is a practical system for cultivating physical health, mental wellbeing, resilience, self-awareness, and a deeper connection with life.",
      image: '/assets/images/footer-bg.png'
    },
    featured: {
      label: 'Training',
      title: 'Yoga Nidra Teacher Training',
      author: 'By Strings of Yoga',
      description:
        'A comprehensive training designed for yoga teachers, therapists, wellbeing practitioners, and anyone wishing to deepen their understanding of Yoga Nidra. Explore its philosophy, the science of relaxation, guided practice techniques, nervous system regulation, and practical teaching skills.',
      price: '40 Hours · Accredited by YogaPros',
      image: 'download5.jpg',
      ctaLabel: 'Enquire Now',
      ctaRoute: '/contact'
    },
    testimonials: [
      {
        id: 'testimonial-elena',
        name: 'Elena Kostis',
        role: 'Advanced Student',
        quote:
          "Finding Strings of Yoga was like finding a piece of myself I hadn't yet met. The depth of instruction and the architectural beauty of the space — both digital and physical — is unparalleled.",
        image: 'download3.jpg'
      }
    ],
    newsletter: {
      title: 'Stay in Balance',
      description: 'Join our circle for monthly rituals, book excerpts, and early access to retreats.',
      buttonLabel: 'Subscribe'
    },
    footer: {
      blurb: 'Cultivating presence through the intersection of ancient practice and modern life.',
      copyright: 'Strings of Yoga. Move · Breathe · Restore · Thrive.',
      columns: [
        {
          title: 'Explore',
          links: [
            { label: 'Wellness Blog', route: '/about' },
            { label: 'Studio Locations', route: '/courses' },
            { label: 'Practices', route: '/resources' }
          ]
        },
        {
          title: 'Support',
          links: [
            { label: 'Privacy Policy', route: '/privacy' },
            { label: 'Terms of Service', route: '/contact' },
            { label: 'Contact Us', route: '/contact' },
            { label: 'Member Login', route: '/admin/login', isAuth: true }
          ]
        }
      ]
    },
    contactSection: {
      eyebrow: "We're here",
      subtitle:
        'Share what you need — booking, questions, or simply hello. We\u2019ll respond with warmth and clarity.',
      heading: 'Connect'
    },
    heroSlides: [],
    quote: { text: '', author: '' }
  };
}

function mergeSiteContent(site: SiteContent): SiteContent {
  const defaults = defaultSiteContent();
  if (!site) return defaults;
  const hero = defaults.hero!;
  return {
    ...site,
    brand: { ...defaults.brand, ...(site.brand ?? {}) },
    hero: {
      ...hero,
      ...(site.hero ?? {}),
      primaryCta: { ...hero.primaryCta!, ...(site.hero?.primaryCta ?? {}) } as { label: string; route: string },
      secondaryCta: { ...(hero.secondaryCta || { label: 'Explore', route: '/about' }), ...(site.hero?.secondaryCta ?? {}) } as { label: string; route: string }
    },
    philosophy: { ...defaults.philosophy, ...(site.philosophy ?? {}) },
    about: { ...defaults.about, ...(site.about ?? {}) },
    featured: { ...defaults.featured, ...(site.featured ?? {}) },
    testimonials: Array.isArray(site.testimonials) && site.testimonials.length ? site.testimonials : (defaults.testimonials ?? []),
    newsletter: { ...defaults.newsletter, ...(site.newsletter ?? {}) },
    footer: { ...defaults.footer, ...(site.footer ?? {}), columns: site.footer?.columns?.length ? site.footer.columns : (defaults.footer!.columns ?? []) },
    contactSection: { ...defaults.contactSection, ...(site.contactSection ?? {}) }
  } as SiteContent;
}