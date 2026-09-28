import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, map, tap } from 'rxjs';
import { Resource } from '../models/resource.model';
import { ContentMedia } from '../models/content.models';
import { environment } from '../../../environments/environment';
import { extractData, toCamelCase } from './api-response.helper';

@Injectable({
  providedIn: 'root'
})
export class ResourceService {
  private readonly baseUrl = environment.apiUrl;

  private resourcesSubject = new BehaviorSubject<Resource[]>([]);
  resources$ = this.resourcesSubject.asObservable();

  constructor(private readonly http: HttpClient) {
    this.loadResources();
  }

  private loadResources(): void {
    this.http.get(`${this.baseUrl}/resources`).pipe(
      extractData<Resource[]>(),
      map(toCamelCase<Resource[]>)
    ).subscribe({
      next: resources => this.resourcesSubject.next(resources),
      error: () => this.resourcesSubject.next([])
    });
  }

  getResources(): Resource[] {
    return this.resourcesSubject.getValue();
  }

  getResourceById(id: string): Observable<Resource> {
    return this.http.get(`${this.baseUrl}/resources/${id}`).pipe(
      extractData<Resource>(),
      map(toCamelCase<Resource>)
    );
  }

  addResource(resource: Omit<Resource, 'id' | 'createdAt' | 'updatedAt'>): Observable<Resource> {
    return this.http.post(`${this.baseUrl}/resources`, resource).pipe(
      extractData<Resource>(),
      map(toCamelCase<Resource>),
      tap(newResource => {
        const resources = this.resourcesSubject.getValue();
        resources.unshift(newResource);
        this.resourcesSubject.next([...resources]);
      })
    );
  }

  updateResource(id: string, updates: Partial<Resource>): Observable<Resource> {
    return this.http.put(`${this.baseUrl}/resources/${id}`, updates).pipe(
      extractData<Resource>(),
      map(toCamelCase<Resource>),
      tap(updated => {
        const resources = this.resourcesSubject.getValue();
        const index = resources.findIndex(r => r.id === id);
        if (index !== -1) {
          resources[index] = updated;
          this.resourcesSubject.next([...resources]);
        }
      })
    );
  }

  deleteResource(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/resources/${id}`).pipe(
      tap(() => {
        const resources = this.resourcesSubject.getValue().filter(r => r.id !== id);
        this.resourcesSubject.next(resources);
      })
    );
  }

  toggleFeatured(id: string): Observable<Resource> {
    const resources = this.resourcesSubject.getValue();
    const resource = resources.find(r => r.id === id);
    const featured = resource ? !resource.featured : true;

    return this.http.patch(`${this.baseUrl}/resources/${id}`, { featured }).pipe(
      extractData<Resource>(),
      map(toCamelCase<Resource>),
      tap(updated => {
        const all = this.resourcesSubject.getValue();
        const index = all.findIndex(r => r.id === id);
        if (index !== -1) {
          all[index] = updated;
          this.resourcesSubject.next([...all]);
        }
      })
    );
  }

  getFeaturedResources(): Resource[] {
    return this.resourcesSubject.getValue().filter(r => r.featured);
  }

  toContentMedia(): ContentMedia[] {
    return this.resourcesSubject.getValue().map(resourceToContentMedia);
  }
}

/** Maps an admin-managed Resource to the public ContentMedia shape used by the site. */
export function resourceToContentMedia(r: Resource): ContentMedia {
  let type: ContentMedia['type'] = 'image';
  switch (r.type) {
    case 'audio': type = 'audio'; break;
    case 'video':
    case 'youtube':
    case 'vimeo': type = 'video'; break;
    case 'pdf':
    case 'document': type = 'pdf'; break;
    case 'image': type = 'image'; break;
    default: type = 'video'; break;
  }

  return {
    id: r.id,
    title: r.title || 'Untitled',
    type,
    url: r.mediaUrl || '',
    thumbnailUrl: r.thumbnailUrl || r.mediaUrl,
    description: r.description,
    isFeatured: r.featured,
    category: r.tags?.[0] || (r.type ? r.type.charAt(0).toUpperCase() + r.type.slice(1) : 'Resource')
  };
}
