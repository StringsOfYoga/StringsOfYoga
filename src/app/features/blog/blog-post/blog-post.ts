import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { BlogService } from '../../../core/services/blog.service';
import { SeoService } from '../../../core/services/seo.service';
import { BlogPost } from '../../../core/models/content.models';
import DOMPurify from 'dompurify';

@Component({
  selector: 'app-blog-post',
  imports: [RouterLink, DatePipe],
  templateUrl: './blog-post.html',
  styleUrl: './blog-post.scss'
})
export class BlogPostPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly blog = inject(BlogService);
  private readonly seo = inject(SeoService);
  private readonly sanitizer = inject(DomSanitizer);
  post?: BlogPost;
  safeBody?: SafeHtml;
  paragraphBody = '';
  safeVideoUrl?: SafeResourceUrl;
  hasVideo = false;

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';
    this.blog.getBySlug(slug).subscribe(post => {
      this.post = post;
      if (post) {
        const p = post;
        p.body = p.body ?? '';
        this.safeVideoUrl = this.toEmbedUrl(p.videoUrl);
        this.hasVideo = !!this.safeVideoUrl;
        const raw = p.body;
        const isHtml = /<[a-z][\s\S]*>/i.test(raw);
        const html = isHtml
          ? raw
          : raw
              .split(/\n{2,}/)
              .map(p => `<p>${p.trim().replace(/\n/g, '<br/>')}</p>`)
              .join('');
        const clean = DOMPurify.sanitize(html, {
          ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder'],
          ALLOWED_TAGS: [
            'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr',
            'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup',
            'blockquote', 'ol', 'ul', 'li', 'pre', 'code',
            'a', 'img', 'iframe', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
            'figure', 'figcaption', 'span', 'div'
          ],
          ALLOWED_ATTR: [
            'href', 'target', 'rel', 'src', 'alt', 'title', 'class', 'style',
            'width', 'height', 'allow', 'allowfullscreen', 'frameborder'
          ],
          ALLOW_DATA_ATTR: false
        });
        this.safeBody = this.sanitizer.bypassSecurityTrustHtml(clean);
        this.paragraphBody = clean;
        this.seo.setPage({
          title: post.title,
          description: post.excerpt,
          image: post.image
        });
      }
    });
  }

  /** Converts a YouTube share/watch/tube link into an embeddable video URL. */
  private toEmbedUrl(url?: string): SafeResourceUrl | undefined {
    if (!url) return undefined;
    const trimmed = url.trim();
    if (!trimmed) return undefined;

    const match = trimmed.match(
      /(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|v\/|\?v=)|youtu\.be\/)([\w-]{6,})/
    );
    if (match) {
      return this.sanitizer.bypassSecurityTrustResourceUrl(
        `https://www.youtube-nocookie.com/embed/${match[1]}`
      );
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return this.sanitizer.bypassSecurityTrustResourceUrl(trimmed);
    }
    return undefined;
  }
}