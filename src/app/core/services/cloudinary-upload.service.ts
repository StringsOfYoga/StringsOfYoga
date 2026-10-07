import { Injectable } from '@angular/core';
import { HttpClient, HttpEventType, HttpResponse } from '@angular/common/http';
import { Observable, throwError, of, from } from 'rxjs';
import { filter, map, catchError, tap, switchMap } from 'rxjs/operators';
import { CloudinaryUploadResult, UploadConfig, DEFAULT_UPLOAD_CONFIG } from '../models/media.model';
import { environment } from '../../../environments/environment';
import { extractData } from './api-response.helper';

interface UploadSignature {
  signed?: boolean;
  cloud_name?: string;
  api_key?: string;
  timestamp?: number;
  signature?: string;
  folder?: string;
}

/** Per-upload tuning. Images are downscaled/re-encoded before they leave the browser. */
export interface ImageUploadOptions {
  /** Disable compression (video/audio/pdf always skip it anyway). */
  compress?: boolean;
  maxWidth?: number;
  maxHeight?: number;
  /** 0..1, JPEG/WebP encoder quality. */
  quality?: number;
}

/** Images smaller than this (and already within bounds) are uploaded as-is. */
const COMPRESS_MIN_BYTES = 150 * 1024;
/** Formats we never re-encode (animation / vector would be destroyed). */
const SKIP_COMPRESSION = ['image/gif', 'image/svg+xml', 'image/avif'];

@Injectable({
  providedIn: 'root'
})
export class CloudinaryUploadService {
  private config: UploadConfig = DEFAULT_UPLOAD_CONFIG;

  constructor(private http: HttpClient) {}

  configure(config: Partial<UploadConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Uploads a file to Cloudinary. When the backend is configured with Cloudinary
   * credentials it returns a server-signed upload signature first (secure); otherwise
   * the upload falls back to the unsigned preset so nothing breaks.
   *
   * Images are compressed/resized in the browser first (see `compressImage`) so a
   * full-resolution camera file is never pushed over the wire for a card-sized slot.
   */
  uploadFile(file: File, folder: string = 'soy', onProgress?: (progress: number) => void, options: ImageUploadOptions = {}): Observable<CloudinaryUploadResult> {
    return from(this.prepareFile(file, options)).pipe(
      switchMap(prepared => this.uploadPrepared(prepared, folder, onProgress)),
      catchError(error => {
        return throwError(() => new Error(`Cloudinary upload failed: ${error?.message || 'unknown error'}`));
      })
    );
  }

  /** Resizes + re-encodes an image when it exceeds the given bounds. */
  compressImage(file: File, options: ImageUploadOptions = {}): Promise<File> {
    return this.prepareFile(file, options);
  }

  private async prepareFile(file: File, options: ImageUploadOptions = {}): Promise<File> {
    const wantsCompression = options.compress !== false && file.type.startsWith('image/');
    if (!wantsCompression || SKIP_COMPRESSION.includes(file.type)) return file;

    const maxWidth = options.maxWidth ?? 1200;
    const maxHeight = options.maxHeight ?? 1200;
    const quality = options.quality ?? 0.82;

    try {
      const bitmap = await this.decodeImage(file);
      const { width, height } = bitmap;
      const release = (): void => {
        if (typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) bitmap.close();
      };

      const scale = Math.min(1, maxWidth / width, maxHeight / height);
      const targetWidth = Math.max(1, Math.round(width * scale));
      const targetHeight = Math.max(1, Math.round(height * scale));
      const needsResize = targetWidth < width || targetHeight < height;
      const needsReencode = file.size > COMPRESS_MIN_BYTES || file.type === 'image/png';

      if (!needsResize && !needsReencode) {
        release();
        return file;
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const context = canvas.getContext('2d');
      if (!context) {
        release();
        throw new Error('image compression is not supported by this browser');
      }
      // JPEG has no alpha channel; fill white so PNG transparency does not turn black.
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, targetWidth, targetHeight);
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap as CanvasImageSource, 0, 0, targetWidth, targetHeight);
      release();

      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, outputType, quality));
      if (!blob) throw new Error('image compression failed');
      if (blob.size >= file.size && !needsResize) return file;

      const name = file.name.replace(/\.[^.]+$/, '') + (outputType === 'image/png' ? '.png' : '.jpg');
      return new File([blob], name, { type: outputType, lastModified: Date.now() });
    } catch (error: any) {
      // Never silently upload a full-resolution original when compression was asked for.
      throw new Error(error?.message || 'image compression failed');
    }
  }

  private decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(file);
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('could not read image'));
      };
      image.src = url;
    });
  }

  private uploadPrepared(file: File, folder: string, onProgress?: (progress: number) => void): Observable<CloudinaryUploadResult> {
    return this.getSignedUploadParams(folder).pipe(
      switchMap(sig => {
        const formData = new FormData();
        formData.append('file', file);

        const cloudName = sig.signed ? sig.cloud_name || this.config.cloudName : this.config.cloudName;

        if (sig.signed) {
          formData.append('api_key', sig.api_key || '');
          formData.append('timestamp', String(sig.timestamp));
          formData.append('signature', sig.signature || '');
          formData.append('folder', sig.folder || folder);
        } else {
          formData.append('upload_preset', this.config.uploadPreset);
          formData.append('folder', folder);
        }

        const url = `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`;

        return this.http.post<CloudinaryUploadResult>(url, formData, {
          reportProgress: true,
          observe: 'events'
        }).pipe(
          tap(event => {
            if (event.type === HttpEventType.UploadProgress && onProgress) {
              onProgress(Math.round((event.loaded / (event.total || 1)) * 100));
            }
          }),
          filter(event => event.type === HttpEventType.Response),
          map(event => (event as HttpResponse<CloudinaryUploadResult>).body as CloudinaryUploadResult)
        );
      })
    );
  }

  uploadMultiple(files: File[], folder: string = 'soy'): Observable<CloudinaryUploadResult[]> {
    const uploads = files.map(file => this.uploadFile(file, folder));
    return new Observable<CloudinaryUploadResult[]>(observer => {
      const results: CloudinaryUploadResult[] = [];
      let completed = 0;

      uploads.forEach((upload$, index) => {
        upload$.subscribe({
          next: result => {
            results[index] = result;
            completed++;
            if (completed === files.length) {
              observer.next(results);
              observer.complete();
            }
          },
          error: err => observer.error(err)
        });
      });
    });
  }

  /** Requests a signed upload from the backend; falls back to unsigned mode when unavailable. */
  private getSignedUploadParams(folder: string): Observable<UploadSignature> {
    return this.http.post(`${environment.apiUrl}/media/signature`, {
      fileName: '',
      fileType: 'auto',
      folder
    }).pipe(
      extractData<UploadSignature>(),
      map(sig => {
        const s: UploadSignature = sig || {};
        return { ...s, signed: s.signed === true };
      }),
      catchError(() => of({ signed: false, folder } as UploadSignature))
    );
  }

  /** Deletes an asset from Cloudinary through the authenticated backend. */
  destroy(publicId: string, resourceType: string = 'image'): Observable<any> {
    if (!publicId) return of(null);
    return this.http.post(`${environment.apiUrl}/media/destroy`, { publicId, resourceType }).pipe(
      extractData<string>(),
      catchError(error => throwError(() => new Error(`Cloudinary delete failed: ${error.message}`)))
    );
  }

  getOptimizedUrl(publicId: string, options: {
    width?: number;
    height?: number;
    quality?: string;
    format?: string;
    crop?: string;
  } = {}): string {
    const { width, height, quality = 'auto', format = 'auto', crop = 'fill' } = options;
    let transformations = `f_${format},q_${quality},c_${crop}`;

    if (width) transformations += `,w_${width}`;
    if (height) transformations += `,h_${height}`;

    return `https://res.cloudinary.com/${this.config.cloudName}/image/upload/${transformations}/${publicId}`;
  }

  getVideoUrl(publicId: string, options: {
    width?: number;
    height?: number;
    quality?: string;
  } = {}): string {
    const { width, height, quality = 'auto' } = options;
    let transformations = `q_${quality}`;

    if (width) transformations += `,w_${width}`;
    if (height) transformations += `,h_${height}`;

    return `https://res.cloudinary.com/${this.config.cloudName}/video/upload/${transformations}/${publicId}`;
  }
}