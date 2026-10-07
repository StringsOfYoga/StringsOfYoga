import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentDataService } from '../../../core/services/content-data.service';
import { SiteBrand, SiteContent } from '../../../core/models/content.models';
import { SocialLinks } from '../social-links/social-links';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, SocialLinks],
  templateUrl: './footer.html',
  styleUrl: './footer.scss'
})
export class Footer implements OnInit {
  private readonly content = inject(ContentDataService);
  brand?: SiteBrand;
  site?: SiteContent;
  readonly year = new Date().getFullYear();

  ngOnInit(): void {
    this.content.getSiteContent().subscribe(site => {
      this.site = site;
      this.brand = site.brand;
    });
  }
}