import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MediaRequest, GalleryMedia } from '../models/api.models';
import { extractData, toCamelCase } from './api-response.helper';

@Injectable({
  providedIn: 'root'
})
export class MediaService {
  private readonly baseUrl = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  createMedia(payload: MediaRequest): Observable<any> {
    return this.http.post(`${this.baseUrl}/media`, payload);
  }

  deleteMedia(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/media/${id}`);
  }

  getAll(): Observable<GalleryMedia[]> {
    return this.http.get(`${this.baseUrl}/media/search`, { params: { q: '' } }).pipe(
      extractData<GalleryMedia[]>(),
      map(list => toCamelCase<GalleryMedia[]>(list))
    );
  }

  updateMedia(id: string, payload: Partial<GalleryMedia>): Observable<any> {
    return this.http.put(`${this.baseUrl}/media/${id}`, payload).pipe(
      extractData<GalleryMedia>(),
      map(media => toCamelCase<GalleryMedia>(media))
    );
  }

  getFeaturedMedia(): Observable<any> {
    return this.http.get(`${this.baseUrl}/media/featured`);
  }

  getMediaByCollection(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/media/collection/${id}`);
  }

  searchMedia(query: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/media/search`, {
      params: { q: query }
    });
  }

  getUploadSignature(payload: { fileName: string; fileType: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/media/signature`, payload);
  }
}