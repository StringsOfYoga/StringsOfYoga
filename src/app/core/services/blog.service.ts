import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, catchError, map, of, tap } from 'rxjs';
import { BlogPost } from '../models/content.models';
import { environment } from '../../../environments/environment';
import { extractData, toCamelCase } from './api-response.helper';

@Injectable({ providedIn: 'root' })
export class BlogService {
  private readonly baseUrl = `${environment.apiUrl}/blog`;
  private readonly mockBase = '/assets/data';

  private postsSubject = new BehaviorSubject<BlogPost[]>([]);
  posts$ = this.postsSubject.asObservable();

  constructor(private readonly http: HttpClient) {
    this.loadPosts();
  }

  private loadPosts(): void {
    this.http.get(this.baseUrl).pipe(
      extractData<BlogPost[]>(),
      map(list => normalizeList(toCamelCase<BlogPost[]>(list))),
      catchError(() => this.loadMockPosts())
    ).subscribe({
      next: posts => this.postsSubject.next(posts || []),
      error: () => this.loadMockPosts().subscribe(p => this.postsSubject.next(p))
    });
  }

  private loadMockPosts(): Observable<BlogPost[]> {
    return this.http.get<BlogPost[]>(`${this.mockBase}/blog-posts.json`).pipe(
      catchError(() => of([])),
      map(list =>
        (list || []).map(p => ({
          ...p,
          id: p.id ?? p.slug,
          image: p.image ?? '',
          readMinutes: p.readMinutes ?? 4,
          body: p.body ?? ''
        }))
      )
    );
  }

  getPosts(): BlogPost[] {
    return this.postsSubject.getValue();
  }

  refresh(): void {
    this.loadPosts();
  }

  getAll(): Observable<BlogPost[]> {
    return this.http.get(this.baseUrl).pipe(
      extractData<BlogPost[]>(),
      map(list => normalizeList(toCamelCase<BlogPost[]>(list))),
      catchError(() => this.loadMockPosts())
    );
  }

  getBySlug(slug: string): Observable<BlogPost | undefined> {
    return this.http.get(`${this.baseUrl}/${slug}`).pipe(
      extractData<BlogPost>(),
      map(post => normalizePost(toCamelCase<BlogPost>(post))),
      catchError(() =>
        this.loadMockPosts().pipe(map(list => list.find(p => p.slug === slug)))
      )
    );
  }

  create(post: Partial<BlogPost>): Observable<BlogPost> {
    return this.http.post(this.baseUrl, toApiShape(post)).pipe(
      extractData<BlogPost>(),
      map(created => normalizePost(toCamelCase<BlogPost>(created))),
      tap(created => {
        const posts = this.postsSubject.getValue();
        this.postsSubject.next([created, ...posts]);
      })
    );
  }

  update(id: string, post: Partial<BlogPost>): Observable<BlogPost> {
    return this.http.put(`${this.baseUrl}/${id}`, toApiShape(post)).pipe(
      extractData<BlogPost>(),
      map(updated => normalizePost(toCamelCase<BlogPost>(updated))),
      tap(updated => {
        const posts = this.postsSubject.getValue();
        const index = posts.findIndex(p => p.id === id);
        if (index !== -1) {
          posts[index] = updated;
          this.postsSubject.next([...posts]);
        }
      })
    );
  }

  delete(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        const posts = this.postsSubject.getValue().filter(p => p.id !== id);
        this.postsSubject.next(posts);
      })
    );
  }

  toggleFeatured(id: string): Observable<BlogPost> {
    const posts = this.postsSubject.getValue();
    const post = posts.find(p => p.id === id);
    const featured = post ? !post.featured : true;

    return this.http.patch(`${this.baseUrl}/${id}`, { featured }).pipe(
      extractData<BlogPost>(),
      map(p => normalizePost(toCamelCase<BlogPost>(p))),
      tap(updated => {
        const all = this.postsSubject.getValue();
        const index = all.findIndex(p => p.id === id);
        if (index !== -1) {
          all[index] = updated;
          this.postsSubject.next([...all]);
        }
      })
    );
  }
}

function normalizePost(post: BlogPost): BlogPost {
  if (!post) return post;
  const p: any = { ...post };
  if (!p.image && p.coverImage) p.image = p.coverImage;
  delete p.coverImage;
  return p as BlogPost;
}

function normalizeList(posts: BlogPost[]): BlogPost[] {
  return (posts || []).map(p => normalizePost(p));
}

/** Maps the frontend camelCase shape to the API's PascalCase-backed fields. */
function toApiShape(post: Partial<BlogPost>): Record<string, unknown> {
  const shape: Record<string, unknown> = {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    category: post.category,
    author: post.author,
    date: post.date,
    coverImage: post.image,
    coverImagePublicId: (post as any).coverImagePublicId,
    body: post.body,
    isExternal: post.isExternal,
    externalUrl: post.externalUrl,
    videoUrl: (post as any).videoUrl,
    featured: (post as any).featured
  };
  Object.keys(shape).forEach(k => {
    if (shape[k] === undefined) delete shape[k];
  });
  return shape;
}