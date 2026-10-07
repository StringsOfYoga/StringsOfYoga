import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CloudinaryUploadService } from '../../../core/services/cloudinary-upload.service';
import { CARD_IMAGE_WIDTH, cardImageUrl } from '../../../core/utils/cloudinary-url';

@Component({
  selector: 'app-image-picker',
  imports: [CommonModule, FormsModule],
  templateUrl: './image-picker.html',
  styleUrl: './image-picker.scss'
})
export class ImagePicker {
  @Input() label = 'Image';
  @Input() folder = 'soy/site';
  @Input() align: 'left' | 'top' = 'top';
  @Input() value = '';
  /** Cloudinary public id of the stored asset (empty for pasted URLs). */
  @Input() publicId = '';
  /** Delivery width used for the stored asset — card-sized by default. */
  @Input() maxWidth = CARD_IMAGE_WIDTH;
  @Input() maxHeight = CARD_IMAGE_WIDTH;
  @Output() valueChange = new EventEmitter<string>();
  @Output() publicIdChange = new EventEmitter<string>();

  uploading = false;
  uploadError = '';

  constructor(private readonly cloudinary: CloudinaryUploadService) {}

  /** Preview only — request a small asset instead of the stored original. */
  previewUrl(): string {
    return cardImageUrl(this.value);
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploading = true;
    this.uploadError = '';

    this.cloudinary.uploadFile(file, this.folder, undefined, {
      maxWidth: this.maxWidth,
      maxHeight: this.maxHeight
    }).subscribe({
      next: result => {
        this.setValue(result?.secure_url || '', result?.public_id || '');
        this.uploading = false;
        input.value = '';
      },
      error: (err: Error) => {
        this.uploadError = err.message || 'Upload failed';
        this.uploading = false;
        input.value = '';
      }
    });
  }

  setValue(value: string, publicId?: string): void {
    this.value = value;
    this.valueChange.emit(value);

    if (publicId !== undefined) {
      this.publicId = publicId;
      this.publicIdChange.emit(publicId);
    }
  }

  clear(): void {
    this.setValue('', '');
  }
}