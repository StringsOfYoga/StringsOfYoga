import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHero } from '../../shared/components/page-hero/page-hero';
import { SeoService } from '../../core/services/seo.service';

@Component({
  selector: 'app-terms',
  imports: [RouterLink, PageHero],
  templateUrl: './terms.html',
  styleUrl: './terms.scss'
})
export class Terms implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.setPage({
      title: 'Terms of Service',
      description: 'The terms that apply when you book classes or workshops with Strings of Yoga.'
    });
  }
}