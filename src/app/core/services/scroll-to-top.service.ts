import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Injectable({ providedIn: 'root' })
export class ScrollToTopService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  init(): void {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef))
      )
      .subscribe(e => {
        if (e.urlAfterRedirects.includes('#')) return;
        this.scrollToTop();
      });
  }

  private scrollToTop(): void {
    const doc = this.document;
    const view = doc.defaultView;

    if (view) {
      view.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }

    for (const el of [doc.documentElement, doc.body] as HTMLElement[]) {
      if (!el) continue;
      el.scrollTop = 0;
      el.scrollLeft = 0;
    }

    for (const el of Array.from(doc.querySelectorAll<HTMLElement>('*'))) {
      if (el.scrollTop > 0) el.scrollTop = 0;
    }
  }
}