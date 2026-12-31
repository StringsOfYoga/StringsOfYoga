import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ContentDataService } from '../../../core/services/content-data.service';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  SiteContent,
  SiteBrand,
  HeroContent,
  PhilosophyContent,
  AboutContent,
  FeaturedContent,
  NewsletterContent,
  FooterContent,
  Testimonial
} from '../../../core/models/content.models';
import { ImagePicker } from '../../../shared/components/image-picker/image-picker';
import { RichTextEditor } from '../../../shared/components/rich-text-editor/rich-text-editor';
import { SITE_ROUTES, cloneFooterDefaultColumns, isValidSiteRoute } from '../../../core/data/footer-links';

type Cta = { label: string; route: string };

interface SiteContentForm {
  brand: SiteBrand;
  hero: HeroContent & { primaryCta: Cta; secondaryCta: Cta };
  philosophy: PhilosophyContent;
  about: AboutContent;
  featured: FeaturedContent;
  newsletter: NewsletterContent & { buttonLabel: string };
  footer: FooterContent;
  contactSection: { eyebrow: string; subtitle: string; heading: string };
  testimonials: Testimonial[];
}

@Component({
  selector: 'app-admin-settings',
  imports: [CommonModule, FormsModule, ImagePicker, RichTextEditor],
  templateUrl: './admin-settings.html',
  styleUrl: './admin-settings.scss'
})
export class AdminSettings implements OnInit {
  tabs = [
    { id: 'brand', label: 'Brand' },
    { id: 'hero', label: 'Hero' },
    { id: 'philosophy', label: 'Philosophy' },
    { id: 'about', label: 'About' },
    { id: 'featured', label: 'Featured Training' },
    { id: 'newsletter', label: 'Newsletter' },
    { id: 'footer', label: 'Footer' },
    { id: 'contact', label: 'Contact' },
    { id: 'testimonials', label: 'Testimonials' },
    { id: 'security', label: 'Security' }
  ];

  readonly siteRoutes = SITE_ROUTES;

  activeTab = 'brand';
  form: SiteContentForm | null = null;
  loading = true;
  saving = false;
  savedMsg = '';
  errorMsg = '';

  passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
  changingPassword = false;
  passwordError = '';

  private readonly toast = inject(ToastService);

  constructor(private readonly content: ContentDataService, private readonly auth: AuthService) {}

  ngOnInit(): void {
    this.content.getSiteContent().subscribe({
      next: data => {
        this.form = this.ensureShape(data);
        this.loading = false;
      },
      error: () => {
        this.errorMsg = 'Could not load site content. Please refresh and try again.';
        this.loading = false;
      }
    });
  }

  switchTab(tabId: string): void {
    this.activeTab = tabId;
  }

  validateFooter(): string | null {
    const columns = this.form?.footer?.columns ?? [];
    for (const column of columns) {
      if (!column.title?.trim()) return 'Every footer column needs a title.';
      if (!column.links?.length) return `Column "${column.title}" has no links.`;
      for (const link of column.links) {
        const label = link.label?.trim() ?? '';
        const route = link.route?.trim() ?? '';
        if (!label) return `Column "${column.title}" has a link with no label.`;
        if (!route) return `"${label}" in "${column.title}" has no route.`;
        if (!isValidSiteRoute(route)) {
          return `"${label}" in "${column.title}" points to "${route}", which is not a valid page.`;
        }
      }
    }
    return null;
  }

  resetFooterLinks(): void {
    if (!this.form?.footer) return;
    this.form.footer.columns = cloneFooterDefaultColumns() as FooterContent['columns'];
    this.errorMsg = '';
    this.toast.success('Footer links reset to defaults. Save to publish.');
  }

  save(): void {
    if (!this.form) return;

    const footerError = this.validateFooter();
    if (footerError) {
      this.savedMsg = '';
      this.errorMsg = footerError;
      this.toast.error(footerError);
      return;
    }

    this.saving = true;
    this.savedMsg = '';
    this.errorMsg = '';

    this.content.saveSiteContent(this.form).subscribe({
      next: () => {
        this.saving = false;
        this.savedMsg = 'Site content saved and published.';
        this.toast.success('Site content saved and published.');
        setTimeout(() => (this.savedMsg = ''), 4000);
      },
      error: (err: Error) => {
        this.saving = false;
        const message = (err as any)?.message || 'Save failed. Please try again.';
        this.errorMsg = message;
        this.toast.error(message);
      }
    });
  }

  changePassword(): void {
    this.passwordError = '';
    const { currentPassword, newPassword, confirmPassword } = this.passwordForm;

    if (!currentPassword || !newPassword || !confirmPassword) {
      this.passwordError = 'Please fill in all password fields.';
      return;
    }
    if (newPassword.trim().length < 8) {
      this.passwordError = 'New password must be at least 8 characters.';
      return;
    }
    if (newPassword !== confirmPassword) {
      this.passwordError = 'New password and confirmation do not match.';
      return;
    }
    if (newPassword === currentPassword) {
      this.passwordError = 'New password must be different from the current password.';
      return;
    }

    this.changingPassword = true;
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.changingPassword = false;
        this.passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
        this.toast.success('Password updated.');
      },
      error: (err: any) => {
        this.changingPassword = false;
        const message = err?.error?.message || err?.message || 'Could not change password.';
        this.passwordError = message;
        this.toast.error(message);
      }
    });
  }

  // ---------- Testimonials ----------

  addTestimonial(): void {
    if (!this.form || !this.form.testimonials) return;
    this.form.testimonials.push({
      id: 't' + Date.now(),
      name: '',
      role: '',
      quote: '',
      image: ''
    });
  }

  removeTestimonial(index: number): void {
    this.form?.testimonials?.splice(index, 1);
  }

  moveTestimonial(index: number, dir: number): void {
    const list = this.form?.testimonials;
    if (!list) return;
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(target, 0, item);
  }

  // ---------- Footer columns ----------

  addFooterColumn(): void {
    if (!this.form?.footer) return;
    this.form.footer.columns.push({ title: '', links: [] });
  }

  removeFooterColumn(index: number): void {
    this.form?.footer?.columns.splice(index, 1);
  }

  addFooterLink(colIndex: number): void {
    const column = this.form?.footer?.columns[colIndex];
    if (!column) return;
    const used = new Set((column.links ?? []).map(l => l.route));
    const route = SITE_ROUTES.find(r => !used.has(r)) ?? SITE_ROUTES[0];
    column.links.push({ label: '', route });
  }

  removeFooterLink(colIndex: number, linkIndex: number): void {
    this.form?.footer?.columns[colIndex].links.splice(linkIndex, 1);
  }

  private ensureShape(data: SiteContent): SiteContentForm {
    data.brand = Object.assign(
      { name: '', slogan: '', mission: '', vision: '', email: '', phone: '' },
      data.brand
    );
    data.hero = Object.assign({ title: '', subtitle: '', videoUrl: '', posterImage: '' }, data.hero || {});
    data.hero.primaryCta = Object.assign({ label: '', route: '' }, data.hero.primaryCta || {});
    data.hero.secondaryCta = Object.assign(
      { label: '', route: '' },
      data.hero.secondaryCta || { label: 'Explore', route: '/about' }
    );
    data.philosophy = Object.assign({ label: '', quote: '', text: '' }, data.philosophy || {});
    data.about = Object.assign({ headline: '', story: '', philosophy: '', image: '' }, data.about || {});
    data.featured = Object.assign(
      { label: '', title: '', author: '', description: '', price: '', image: '', ctaLabel: '', ctaRoute: '' },
      data.featured || {}
    );
    data.newsletter = Object.assign(
      { title: '', description: '', buttonLabel: '' },
      data.newsletter || {}
    );
    data.footer = Object.assign({ blurb: '', copyright: '', columns: [] }, data.footer || {});
    data.contactSection = Object.assign(
      { eyebrow: '', subtitle: '', heading: '' },
      data.contactSection || {}
    );
    data.testimonials = data.testimonials || [];
    return data as unknown as SiteContentForm;
  }
}