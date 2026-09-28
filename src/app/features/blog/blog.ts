import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PageHero } from '../../shared/components/page-hero/page-hero';
import { BlogService } from '../../core/services/blog.service';
import { SeoService } from '../../core/services/seo.service';
import { BlogPost } from '../../core/models/content.models';

@Component({
  selector: 'app-blog',
  imports: [PageHero, RouterLink, DatePipe],
  templateUrl: './blog.html',
  styleUrl: './blog.scss'
})
export class Blog implements OnInit {
  private readonly blog = inject(BlogService);
  private readonly seo = inject(SeoService);
  posts: BlogPost[] = [];

  externalConfirm = false;
  pendingExternal?: BlogPost;

  ngOnInit(): void {
    this.seo.setPage({
      title: 'Blog',
      description:
        'Articles on Yog Nidra, breathwork, anxiety healing, meditation, and gentle self-care.'
    });
    this.blog.posts$.subscribe(data => (this.posts = data ?? []));
  }

  onPostClick(post: BlogPost): void {
    if (post.isExternal) {
      this.pendingExternal = post;
      this.externalConfirm = true;
      return;
    }
  }

  openExternal(): void {
    const url = this.pendingExternal?.externalUrl;
    this.closeExternalConfirm();
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  closeExternalConfirm(): void {
    this.externalConfirm = false;
    this.pendingExternal = undefined;
  }
}