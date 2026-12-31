import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnquiryService } from '../../../core/services/enquiry.service';

@Component({
  selector: 'app-enquiry-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './enquiry-modal.html',
  styleUrl: './enquiry-modal.scss'
})
export class EnquiryModal {
  private readonly enquiryService = inject(EnquiryService);

  @Input() open = false;
  @Input() eventType: 'workshop' | 'course' = 'workshop';
  @Input() eventId = '';
  @Input() eventTitle = '';
  @Input() customerKey = '';

  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<void>();

  form = {
    name: '',
    email: '',
    message: ''
  };

  submitting = false;
  errorMessage = '';

  close(): void {
    this.errorMessage = '';
    this.closed.emit();
  }

  submit(): void {
    this.errorMessage = '';

    if (!this.form.name.trim() || !this.form.email.trim() || !this.form.message.trim()) {
      this.errorMessage = 'Please fill in your name, email, and message.';
      return;
    }

    this.submitting = true;
    this.enquiryService.create({
      name: this.form.name,
      email: this.form.email,
      phone: '',
      category: 'Registration Assistance',
      message: this.form.message,
      eventType: this.eventType,
      eventId: this.eventId,
      eventTitle: this.eventTitle,
      customerKey: this.customerKey || `anon:${this.form.email.trim().toLowerCase()}`
    }).subscribe({
      next: () => {
        this.submitting = false;
        this.form = { name: '', email: '', message: '' };
        this.submitted.emit();
        this.close();
      },
      error: () => {
        this.submitting = false;
        this.errorMessage = 'Unable to submit your enquiry right now. Please try again.';
      }
    });
  }
}