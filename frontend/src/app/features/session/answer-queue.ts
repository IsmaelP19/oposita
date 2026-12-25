import { signal } from '@angular/core';

export type SaveState = 'saved' | 'saving' | 'error';

/**
 * Sends exam answers one at a time, keeping only the last choice for each
 * question. Nothing is lost when the connection drops: unsent answers wait
 * here until `flush` or the next `set` retries them.
 */
export class AnswerQueue {
  private readonly unsaved = new Map<string, number | null>();
  private running: Promise<void> | null = null;
  private readonly current = signal<SaveState>('saved');

  readonly state = this.current.asReadonly();

  constructor(
    private readonly save: (questionId: string, selectedIndex: number | null) => Promise<void>,
  ) {}

  set(questionId: string, selectedIndex: number | null): void {
    this.unsaved.set(questionId, selectedIndex);
    void this.flush();
  }

  /** Resolves to whether every answer has reached the server. */
  async flush(): Promise<boolean> {
    this.running ??= this.drain().finally(() => (this.running = null));
    await this.running;
    return this.unsaved.size === 0;
  }

  private async drain(): Promise<void> {
    for (const [questionId] of this.unsaved) {
      const selectedIndex = this.unsaved.get(questionId) ?? null;
      this.current.set('saving');
      try {
        await this.save(questionId, selectedIndex);
      } catch {
        this.current.set('error');
        return;
      }
      const latest = this.unsaved.get(questionId) ?? null;
      this.unsaved.delete(questionId);
      // Changed while it was being sent: goes again, and the loop reaches it.
      if (latest !== selectedIndex) this.unsaved.set(questionId, latest);
    }
    this.current.set('saved');
  }
}
