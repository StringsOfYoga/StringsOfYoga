export interface FooterDefaultLink {
  label: string;
  route: string;
  isAuth?: boolean;
}

export interface FooterDefaultColumn {
  title: string;
  links: FooterDefaultLink[];
}

export const SITE_ROUTES: string[] = [
  '/',
  '/about',
  '/courses',
  '/workshops',
  '/resources',
  '/blog',
  '/testimonials',
  '/contact',
  '/privacy',
  '/terms',
  '/admin/login'
];

export const FOOTER_DEFAULT_COLUMNS: FooterDefaultColumn[] = [
  {
    title: 'Explore',
    links: [
      { label: 'About', route: '/about' },
      { label: 'Courses', route: '/courses' },
      { label: 'Resources', route: '/resources' }
    ]
  },
  {
    title: 'Support',
    links: [
      { label: 'Privacy Policy', route: '/privacy' },
      { label: 'Terms of Service', route: '/terms' },
      { label: 'Contact Us', route: '/contact' },
      { label: 'Member Login', route: '/admin/login', isAuth: true }
    ]
  }
];

export function cloneFooterDefaultColumns(): FooterDefaultColumn[] {
  return FOOTER_DEFAULT_COLUMNS.map(col => ({
    title: col.title,
    links: col.links.map(link => ({ ...link }))
  }));
}

export function isValidSiteRoute(route: string): boolean {
  return SITE_ROUTES.includes(route);
}