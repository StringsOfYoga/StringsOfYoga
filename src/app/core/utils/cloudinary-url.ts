/**
 * Shared helpers for Cloudinary image delivery.
 *
 * Stored assets stay as uploaded; these helpers only change the *delivery* URL so
 * the browser downloads a card-sized, modern-format asset instead of the original
 * file (keeps free-tier bandwidth low). Non-Cloudinary URLs (local assets,
 * YouTube thumbnails) are returned untouched.
 */

/** Card thumbnails render at ~360x180 CSS px; 640px covers 2x displays comfortably. */
export const CARD_IMAGE_WIDTH = 640;

/** Cover / hero images need more room but still never the camera original. */
export const COVER_IMAGE_WIDTH = 1200;

const CLOUDINARY_HOST = /res\.cloudinary\.com\/([^/]+)\/(image|video|raw)\/upload\//i;
const UPLOAD_TRANSFORM = /\/(image|video|raw)\/upload\/(?:v\d+\/)?([^/]+)\/(.+)$/i;

export interface DeliveryOptions {
  width?: number;
  height?: number;
  /** `c_limit` keeps the original aspect ratio; `c_fill` crops to the box. */
  crop?: 'c_limit' | 'c_fill' | 'c_scale';
}

/**
 * Returns `url` with automatic quality/format and (optional) dimension
 * transformations applied. Non-Cloudinary or already-transformed URLs are
 * returned unchanged.
 */
export function cloudinaryUrl(url: string | undefined | null, options: DeliveryOptions = {}): string {
  if (!url) return '';

  const match = url.match(CLOUDINARY_HOST);
  if (!match) return url;

  const [, cloudName, resourceType, rest] = match;
  if (!cloudName || !resourceType || !rest) return url;

  // Already transformed → keep the stored URL as-is to avoid stacking chains.
  const existing = rest.match(UPLOAD_TRANSFORM);
  if (existing) return url;

  const parts = ['f_auto', 'q_auto'];
  if (options.crop) parts.push(options.crop);
  if (options.width) parts.push(`w_${options.width}`);
  if (options.height) parts.push(`h_${options.height}`);

  return `https://res.cloudinary.com/${cloudName}/${resourceType}/upload/${parts.join(',')}/${rest}`;
}

/** Card-sized thumbnail URL (640px wide, aspect ratio preserved). */
export function cardImageUrl(url: string | undefined | null): string {
  return cloudinaryUrl(url, { width: CARD_IMAGE_WIDTH, crop: 'c_limit' });
}

/** Cover-style image URL (1200px wide, aspect ratio preserved). */
export function coverImageUrl(url: string | undefined | null): string {
  return cloudinaryUrl(url, { width: COVER_IMAGE_WIDTH, crop: 'c_limit' });
}

/** The placeholder family to show when a resource has no thumbnail. */
export type PlaceholderKind = 'audio' | 'video' | 'pdf' | 'document' | 'image' | 'link';

/**
 * Maps a resource/media type to a placeholder family. `category` is used as a
 * hint so a `document` is not rendered with the PDF glyph and a link is not
 * rendered as an image.
 */
export function placeholderFor(type: string | undefined, category?: string): PlaceholderKind {
  const hint = (category || '').toLowerCase();
  const value = (type || '').toLowerCase();

  if (hint.includes('document') || value.includes('document')) return 'document';
  if (hint.includes('link') || value.includes('external') || value.includes('link')) return 'link';
  if (value.includes('pdf')) return 'pdf';
  if (value.includes('audio') || value.includes('music')) return 'audio';
  if (value.includes('video') || value.includes('youtube') || value.includes('vimeo')) return 'video';

  return 'image';
}

/** True when the URL is a Cloudinary-hosted asset. */
export function isCloudinaryUrl(url: string | undefined | null): boolean {
  return !!url && CLOUDINARY_HOST.test(url);
}