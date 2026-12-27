import { inject, Injectable, signal } from '@angular/core';
import { Backup, type FoundCopy } from '../../../backend/src/local/backup';
import { LocalEngine } from '../../../backend/src/local/engine';
import { ToastService } from '../app/core/toast.service';
import { database, folder } from './native';

/** The study engine of the app and its copies in iCloud Drive. */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly toast = inject(ToastService);
  readonly engine = new LocalEngine(database);
  private readonly backup = new Backup(this.engine, folder);

  /** Undefined until it is known. Null if none was chosen. */
  readonly folderName = signal<string | null | undefined>(undefined);
  readonly copiedAt = signal<string | null>(null);
  readonly pending = signal(false);
  /** Why the last copy could not be saved. */
  readonly failure = signal<string | null>(null);

  constructor() {
    // iOS may close the app at any time after leaving it. What is not copied by
    // then is copied the next time it opens.
    document.addEventListener('visibilitychange', () => void this.copyIfPending());
    void this.refresh().then(() => this.copyIfPending());
  }

  async pickFolder(): Promise<void> {
    this.folderName.set((await folder.pick()).name);
    this.failure.set(null);
  }

  /** Saves a copy now. The failure is thrown. */
  async copy(): Promise<void> {
    try {
      await this.backup.copy();
      this.failure.set(null);
    } catch (error) {
      this.failure.set(message(error));
      throw error;
    } finally {
      await this.readState();
    }
  }

  /** Saves a copy if something changed. Says it once if it cannot. */
  async copyIfPending(): Promise<void> {
    try {
      await this.readState();
      if (!this.pending() || !this.folderName()) return;
      const known = this.failure() !== null;
      await this.copy().catch(() => {
        if (!known) {
          this.toast.error('No se ha guardado la copia en iCloud. Mira el motivo en Ajustes.');
        }
      });
    } catch (error) {
      console.error(error);
    }
  }

  find() {
    return this.backup.find();
  }

  async restore(copy: FoundCopy): Promise<void> {
    await this.backup.restore(copy);
    await this.copyIfPending();
  }

  /** Without a folder there is nowhere to keep it, and that must not stop anything. */
  async keepCurrent(): Promise<void> {
    await this.backup.keepCurrent().catch((error: unknown) => console.error(error));
  }

  async updateBank(): Promise<{ questions: number; added: number }> {
    const result = await this.backup.updateBank();
    await this.copyIfPending();
    return result;
  }

  private async refresh(): Promise<void> {
    try {
      this.folderName.set((await folder.status()).name);
    } catch (error) {
      // Chosen, but it cannot be opened now.
      this.folderName.set(null);
      this.failure.set(message(error));
    }
  }

  private async readState(): Promise<void> {
    const { copiedAt, pending } = await this.backup.state();
    this.copiedAt.set(copiedAt);
    this.pending.set(pending);
  }
}

/** Errors of the plugins and of the engine, already in Spanish. */
export function message(error: unknown): string {
  return (error as { message?: string } | null)?.message ?? 'Algo ha fallado. Inténtalo de nuevo.';
}

export function wasCancelled(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'CANCELED';
}
