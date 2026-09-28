import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  kind: ToastKind;
  text: string;
  id: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly state = new BehaviorSubject<ToastMessage[]>([]);
  readonly toasts$ = this.state.asObservable();

  private counter = 0;

  success(text: string): void {
    this.push('success', text);
  }

  error(text: string): void {
    this.push('error', text);
  }

  info(text: string): void {
    this.push('info', text);
  }

  dismiss(id: number): void {
    this.state.next(this.state.getValue().filter(t => t.id !== id));
  }

  private push(kind: ToastKind, text: string): void {
    const toast: ToastMessage = { kind, text, id: ++this.counter };
    this.state.next([...this.state.getValue(), toast]);
    setTimeout(() => this.dismiss(toast.id), 4000);
  }
}