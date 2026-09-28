import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ContactService, ContactMessage } from '../../../core/services/contact.service';
import { NewsletterService, NewsletterSubscriber } from '../../../core/services/newsletter.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-messages',
  imports: [CommonModule],
  templateUrl: './admin-messages.html',
  styleUrl: './admin-messages.scss'
})
export class AdminMessages implements OnInit {
  view: 'messages' | 'subscribers' = 'messages';
  messages: ContactMessage[] = [];
  subscribers: NewsletterSubscriber[] = [];
  loading = true;
  filter: 'all' | 'unread' = 'all';

  selected: ContactMessage | null = null;
  detailOpen = false;

  private readonly toast = inject(ToastService);

  constructor(
    private contactService: ContactService,
    private newsletterService: NewsletterService
  ) {}

  ngOnInit(): void {
    this.load();
    this.newsletterService.subscribers$.subscribe(subscribers => {
      this.subscribers = subscribers;
    });
    this.loadSubscribers();
  }

  switchView(view: 'messages' | 'subscribers'): void {
    this.view = view;
  }

  loadSubscribers(): void {
    this.newsletterService.loadSubscribers();
  }

  onDeleteSubscriber(subscriber: NewsletterSubscriber): void {
    if (!confirm(`Remove subscriber "${subscriber.email}"?`)) return;
    this.newsletterService.delete(subscriber.id).subscribe({
      next: () => this.toast.success('Subscriber removed.'),
      error: () => this.toast.error('Failed to remove subscriber.')
    });
  }

  formatSubDate(dateStr: string): string {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  load(): void {
    this.loading = true;
    this.contactService.getAll().subscribe({
      next: messages => {
        this.messages = messages.map(m => ({
          ...m,
          ...this.normalize(m)
        }));
        this.loading = false;
      },
      error: () => {
        this.messages = [];
        this.loading = false;
      }
    });
  }

  private normalize(m: ContactMessage): Partial<ContactMessage> {
    const keys = Object.keys(m) as (keyof ContactMessage)[];
    const out: any = {};
    for (const k of keys) {
      const camel = k.charAt(0).toLowerCase() + k.slice(1);
      out[camel] = (m as any)[k];
    }
    return out;
  }

  get filteredMessages(): ContactMessage[] {
    if (this.filter === 'unread') return this.messages.filter(m => !m.isRead);
    return this.messages;
  }

  get unreadCount(): number {
    return this.messages.filter(m => !m.isRead).length;
  }

  openDetail(message: ContactMessage): void {
    this.selected = message;
    this.detailOpen = true;
    if (!message.isRead) {
      this.toggleRead(message);
    }
  }

  closeDetail(): void {
    this.detailOpen = false;
    this.selected = null;
  }

  toggleRead(message: ContactMessage): void {
    this.contactService.markRead(message.id, !message.isRead).subscribe({
      next: updated => {
        const index = this.messages.findIndex(m => m.id === message.id);
        if (index !== -1) {
          this.messages[index] = { ...this.messages[index], isRead: updated.isRead };
          if (this.selected?.id === message.id) {
            this.selected = this.messages[index];
          }
        }
      },
      error: () => this.toast.error('Failed to update message.')
    });
  }

  onDelete(message: ContactMessage): void {
    if (!confirm(`Delete message from "${message.name}"?`)) return;
    this.contactService.deleteMessage(message.id).subscribe({
      next: () => {
        this.messages = this.messages.filter(m => m.id !== message.id);
        if (this.selected?.id === message.id) {
          this.closeDetail();
        }
        this.toast.success('Message deleted.');
      },
      error: () => this.toast.error('Failed to delete message.')
    });
  }

  replyHref(message: ContactMessage): string {
    return `mailto:${message.email}?subject=Re: ${encodeURIComponent(message.subject || 'Your message')}`;
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  }
}