import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly list = signal<Toast[]>([]);
  readonly items = this.list.asReadonly();

  /** `id` evita repetir el mismo aviso. */
  info(message: string, id: string = message): void {
    if (this.list().some((toast) => toast.id === id)) return;
    this.list.update((list) => [...list, { id, message }]);
    setTimeout(() => this.list.update((list) => list.filter((toast) => toast.id !== id)), 5000);
  }
}
