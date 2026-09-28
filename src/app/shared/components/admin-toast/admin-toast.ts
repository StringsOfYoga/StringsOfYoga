import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-toast',
  imports: [CommonModule],
  templateUrl: './admin-toast.html',
  styleUrl: './admin-toast.scss'
})
export class AdminToast {
  private readonly toast = inject(ToastService);
  toasts$ = this.toast.toasts$;

  dismiss(id: number): void {
    this.toast.dismiss(id);
  }
}