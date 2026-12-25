import { Injectable, signal } from '@angular/core';

export interface Toast {
  message: string;
  kind: 'info' | 'error';
  action?: { label: string; run: () => void };
}

const VISIBLE_MS = 5000;

/** One short message at a time. The shell renders it. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly current = signal<Toast | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly toast = this.current.asReadonly();

  info(message: string): void {
    this.show({ message, kind: 'info' });
  }

  error(message: string): void {
    this.show({ message, kind: 'error' });
  }

  /** Stays until used or dismissed when it has an action. */
  show(toast: Toast): void {
    clearTimeout(this.timer);
    this.current.set(toast);
    if (!toast.action) this.timer = setTimeout(() => this.dismiss(), VISIBLE_MS);
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.current.set(null);
  }
}
