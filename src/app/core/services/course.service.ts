import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, catchError, map, of, switchMap, tap } from 'rxjs';
import { Course } from '../models/content.models';
import { environment } from '../../../environments/environment';
import { extractData, toCamelCase } from './api-response.helper';

@Injectable({ providedIn: 'root' })
export class CourseService {
  private readonly baseUrl = `${environment.apiUrl}/courses`;
  private readonly mockBase = '/assets/data';

  private coursesSubject = new BehaviorSubject<Course[]>([]);
  courses$ = this.coursesSubject.asObservable();

  constructor(private readonly http: HttpClient) {
    this.loadCourses();
  }

  private loadCourses(): void {
    this.http.get(this.baseUrl).pipe(
      extractData<Course[]>(),
      map(list => toCamelCase<Course[]>(list)),
      switchMap(list => (list && list.length ? of(list) : this.loadMockCourses())),
      catchError(() => this.loadMockCourses())
    ).subscribe({
      next: courses => this.coursesSubject.next(courses),
      error: () => this.loadMockCourses().subscribe(c => this.coursesSubject.next(c))
    });
  }

  private loadMockCourses(): Observable<Course[]> {
    return this.http.get<Course[]>(`${this.mockBase}/courses.json`).pipe(
      map(list =>
        (list || []).map(c => ({
          ...c,
          id: c.id ?? c.slug,
          slug: c.slug ?? (c as any).id ?? ''
        }))
      ),
      catchError(() => of([]))
    );
  }

  getCourses(): Course[] {
    return this.coursesSubject.getValue();
  }

  refreshCourses(): void {
    this.loadCourses();
  }

  create(course: Partial<Course>): Observable<Course> {
    return this.http.post(this.baseUrl, course).pipe(
      extractData<Course>(),
      map(c => toCamelCase<Course>(c)),
      tap(created => {
        const courses = this.coursesSubject.getValue();
        this.coursesSubject.next([created, ...courses]);
      })
    );
  }

  update(id: string, course: Partial<Course>): Observable<Course> {
    return this.http.put(`${this.baseUrl}/${id}`, course).pipe(
      extractData<Course>(),
      map(c => toCamelCase<Course>(c)),
      tap(updated => {
        const courses = this.coursesSubject.getValue();
        const index = courses.findIndex(c => c.id === id);
        if (index !== -1) {
          courses[index] = updated;
          this.coursesSubject.next([...courses]);
        }
      })
    );
  }

  delete(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        const courses = this.coursesSubject.getValue();
        this.coursesSubject.next(courses.filter(c => c.id !== id));
      })
    );
  }

  toggleFeatured(id: string): Observable<Course> {
    const courses = this.coursesSubject.getValue();
    const course = courses.find(c => c.id === id);
    const featured = course ? !course.featured : true;

    return this.http.patch(`${this.baseUrl}/${id}`, { featured }).pipe(
      extractData<Course>(),
      map(c => toCamelCase<Course>(c)),
      tap(updated => {
        const all = this.coursesSubject.getValue();
        const index = all.findIndex(c => c.id === id);
        if (index !== -1) {
          all[index] = updated;
          this.coursesSubject.next([...all]);
        }
      })
    );
  }
}