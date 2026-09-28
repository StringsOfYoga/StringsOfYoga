import { Injectable } from '@angular/core';
import { HttpClient, HttpEventType, HttpResponse } from '@angular/common/http';
import { Observable, throwError, of } from 'rxjs';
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
   */
  uploadFile(file: File, folder: string = 'soy', onProgress?: (progress: number) => void): Observable<CloudinaryUploadResult> {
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
          map(event => (event as HttpResponse<CloudinaryUploadResult>).body as CloudinaryUploadResult),
          catchError(error => {
            return throwError(() => new Error(`Cloudinary upload failed: ${error.message}`));
          })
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