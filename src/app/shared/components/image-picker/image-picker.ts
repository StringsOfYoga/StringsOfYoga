import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CloudinaryUploadService } from '../../../core/services/cloudinary-upload.service';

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
  @Output() valueChange = new EventEmitter<string>();

  uploading = false;
  uploadError = '';

  constructor(private readonly cloudinary: CloudinaryUploadService) {}

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploading = true;
    this.uploadError = '';

    this.cloudinary.uploadFile(file, this.folder).subscribe({
      next: result => {
        this.setValue(result?.secure_url || '');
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

  setValue(value: string): void {
    this.value = value;
    this.valueChange.emit(value);
  }

  clear(): void {
    this.setValue('');
  }
}