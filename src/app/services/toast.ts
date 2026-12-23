import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private sequence = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly toasts = signal<Toast[]>([]);

  show(message: string, type: ToastType = 'info', duration = 4000) {
    const id = ++this.sequence;

    this.toasts.update((toasts) => [...toasts.slice(-3), { id, message, type }]);

    if (duration > 0) {
      const timer = setTimeout(() => this.dismiss(id), duration);
      this.timers.set(id, timer);
    }

    return id;
  }

  success(message: string) {
    return this.show(message, 'success', 4000);
  }

  info(message: string) {
    return this.show(message, 'info', 4000);
  }

  warning(message: string) {
    return this.show(message, 'warning', 6000);
  }

  /** Los errores permanecen visibles hasta que el usuario los cierre. */
  error(message: string) {
    return this.show(message, 'error', 0);
  }

  dismiss(id: number) {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }

    this.toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}
