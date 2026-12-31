import DOMPurify from 'dompurify';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/**
 * Convert legacy plain text to HTML (split by blank lines into paragraphs),
 * then sanitize. If the content already contains HTML tags, sanitize as-is
 * after normalizing newlines inside non-HTML blocks is not necessary.
 */
export function sanitizeRichText(
  input: string,
  sanitizer: DomSanitizer
): SafeHtml {
  const raw = (input ?? '').trim();
  if (!raw) {
    return sanitizer.bypassSecurityTrustHtml('');
  }

  const isHtml = /<[a-z][\s\S]*>/i.test(raw);
  const html = isHtml
    ? raw
    : raw
        .split(/\n{2,}/)
        .map((p) => `<p>${p.trim().replace(/\n/g, '<br/>')}</p>`)
        .join('');

  const clean = DOMPurify.sanitize(html, {
    ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'target', 'rel'],
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'br',
      'hr',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'sub',
      'sup',
      'blockquote',
      'ol',
      'ul',
      'li',
      'pre',
      'code',
      'a',
      'img',
      'iframe',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'figure',
      'figcaption',
      'span',
      'div'
    ],
    ALLOWED_ATTR: [
      'href',
      'target',
      'rel',
      'src',
      'alt',
      'title',
      'class',
      'style',
      'width',
      'height',
      'allow',
      'allowfullscreen',
      'frameborder'
    ],
    ALLOW_DATA_ATTR: false
  });

  return sanitizer.bypassSecurityTrustHtml(clean);
}
