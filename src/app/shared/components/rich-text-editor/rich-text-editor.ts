import { Component, Input, Output, EventEmitter, forwardRef } from '@angular/core';
import { NG_VALUE_ACCESSOR, ControlValueAccessor, FormsModule } from '@angular/forms';
import { QuillModule } from 'ngx-quill';
import { CloudinaryUploadService } from '../../../core/services/cloudinary-upload.service';

interface EditorChangedEvent {
  html: string | null;
  text: string;
  source: string;
}

@Component({
  selector: 'app-rich-text-editor',
  imports: [QuillModule, FormsModule],
  templateUrl: './rich-text-editor.html',
  styleUrl: './rich-text-editor.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RichTextEditor),
      multi: true
    }
  ]
})
export class RichTextEditor implements ControlValueAccessor {
  @Input() placeholder = 'Write your post…';
  @Input() minHeight = '360px';
  @Input() folder = 'soy/blog';
  @Output() imageUploading = new EventEmitter<boolean>();

  writing = false;
  private editor: any;
  private _value = '';

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private cloudinary: CloudinaryUploadService) {}

  get value(): string {
    return this._value;
  }

  set value(v: string) {
    this._value = v || '';
  }

  writeValue(value: string): void {
    this.value = value ?? '';
    this.writing = false;
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  modules = {
    toolbar: {
      container: [
        [{ header: [1, 2, 3, 4, 5, 6, false] }],
        ['bold', 'italic', 'underline', 'strike'],
        [{ color: [] }, { background: [] }],
        [{ script: 'sub' }, { script: 'super' }],
        [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
        [{ align: [] }],
        ['blockquote', 'code-block'],
        ['link', 'image', 'video'],
        ['clean']
      ],
      handlers: {
        image: () => this.handleImage()
      }
    },
    clipboard: {
      matchVisual: false
    }
  };

  onEditorCreated(editor: any): void {
    this.editor = editor;
  }

  onContentChanged(event: EditorChangedEvent): void {
    if (!event || event.source === 'api') return;
    this.value = event.html || '';
    this.onChange(this.value);
  }

  onBlur(): void {
    this.onTouched();
  }

  private async handleImage(): Promise<void> {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !this.editor) return;
      const range = this.editor.getSelection(true) || { index: 0, length: 0 };
      this.imageUploading.emit(true);
      try {
        const result = await this.cloudinary
          .uploadFile(file, this.folder)
          .toPromise();
        if (result) {
          this.editor.insertEmbed(range.index, 'image', result.secure_url, 'user');
          this.editor.setSelection(range.index + 1, 0, 'silent');
        }
      } catch {
        window.alert('Image upload failed. Please try again.');
      } finally {
        this.imageUploading.emit(false);
      }
    };
    input.click();
  }
}