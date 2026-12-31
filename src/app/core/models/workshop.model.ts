export interface Workshop {
  id: string;
  title: string;
  description: string;
  date?: string | null;
  dateTba?: boolean;
  time?: string | null;
  location: string;
  coverImage: string;
  ctaText: string;
  ctaLink: string;
  featured: boolean;
  createdAt: string;
}

