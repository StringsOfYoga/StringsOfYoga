import { Component, OnInit, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { PageHero } from '../../shared/components/page-hero/page-hero';
import { ContentDataService } from '../../core/services/content-data.service';
import { SeoService } from '../../core/services/seo.service';
import { SiteContent } from '../../core/models/content.models';
import { sanitizeRichText } from '../../core/utils/rich-text.util';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about',
  imports: [PageHero, RouterLink],
  templateUrl: './about.html',
  styleUrl: './about.scss'
})
export class About implements OnInit {
  private readonly content = inject(ContentDataService);
  private readonly seo = inject(SeoService);
  private readonly sanitizer = inject(DomSanitizer);
  site?: SiteContent;
  safeStory?: SafeHtml;
  safePhilosophy?: SafeHtml;

  ngOnInit(): void {
    this.seo.setPage({
      title: 'About',
      description:
        'Meet the instructor behind Strings of Yoga—mission, vision, and a gentle philosophy of healing through practice.'
    });
    this.content.getSiteContent().subscribe(data => {
      this.site = data;
      this.safeStory = sanitizeRichText(data.about.story, this.sanitizer);
      this.safePhilosophy = sanitizeRichText(data.about.philosophy, this.sanitizer);
    });
  }
}
