export interface SiteBrand {
  name: string;
  slogan: string;
  mission: string;
  vision: string;
  email: string;
  phone: string;
}

export interface HeroSlide {
  title: string;
  description: string;
  image: string;
  ctaPrimary: { label: string; route: string };
  ctaSecondary?: { label: string; route: string };
}

export interface SiteContent {
  brand: SiteBrand;
  hero?: HeroContent;
  philosophy?: PhilosophyContent;
  about: AboutContent;
  featured?: FeaturedContent;
  testimonials?: Testimonial[];
  newsletter?: NewsletterContent;
  footer?: FooterContent;
  contactSection?: ContactSectionContent;
  heroSlides?: HeroSlide[];
  quote?: { text: string; author: string };
}

export interface HeroContent {
  title: string;
  subtitle: string;
  videoUrl: string;
  posterImage: string;
  primaryCta?: { label: string; route: string };
  secondaryCta?: { label: string; route: string };
}

export interface PhilosophyContent {
  label: string;
  quote: string;
  text: string;
}

export interface AboutContent {
  headline: string;
  story: string;
  philosophy: string;
  image: string;
}

export interface FeaturedContent {
  label: string;
  title: string;
  author: string;
  description: string;
  price: string;
  image: string;
  ctaLabel: string;
  ctaRoute: string;
}

export interface NewsletterContent {
  title: string;
  description: string;
  buttonLabel?: string;
}

export interface FooterContent {
  blurb: string;
  copyright: string;
  columns: { title: string; links: { label: string; route: string; isAuth?: boolean }[] }[];
}

export interface ContactSectionContent {
  eyebrow?: string;
  subtitle: string;
  heading?: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  duration: string;
  level: string;
  format: string;
  image: string;
  slug: string;
  featured?: boolean;
  imagePublicId?: string;
}

export interface Workshop {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  duration: string;
  spots: number;
  image: string;
  category: string;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  quote: string;
  image: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author?: string;
  date: string;
  image: string;
  readMinutes: number;
  body: string;
  isExternal?: boolean;
  externalUrl?: string;
  videoUrl?: string;
  coverImagePublicId?: string;
  featured?: boolean;
}

export interface ContentCollection {
  id: string;
  name: string;
  description?: string;
  isFeatured?: boolean;
  image?: string;
}

export interface ContentMedia {
  id: string;
  title: string;
  type: 'audio' | 'video' | 'image' | 'pdf' | string;
  url: string;
  thumbnailUrl?: string;
  collectionId?: string;
  description?: string;
  isFeatured?: boolean;
  category?: string;
}

export interface ContactFormPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}
