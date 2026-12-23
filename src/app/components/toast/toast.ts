import { Component, inject } from '@angular/core';
import { ToastService, ToastType } from '../../services/toast';

@Component({
  selector: 'app-toast-container',
  imports: [],
  templateUrl: './toast.html',
  styleUrl: './toast.css',
})
export class ToastContainer {
  protected readonly toastService = inject(ToastService);

  icon(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'fa-circle-check';
      case 'error':
        return 'fa-circle-exclamation';
      case 'warning':
        return 'fa-triangle-exclamation';
      default:
        return 'fa-circle-info';
    }
  }
}
