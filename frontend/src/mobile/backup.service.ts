import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Backup,
  type Device,
  type FoundCopy,
  type Merged,
} from '../../../backend/src/local/backup';
import { LocalEngine } from '../../../backend/src/local/engine';
import { AuthService } from '../app/core/auth.service';
import { ToastService } from '../app/core/toast.service';
import { database, folder } from './native';

/** The study engine of the app and its copies in iCloud Drive. */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly engine = new LocalEngine(database);
  private readonly backup = new Backup(this.engine, folder);

  private readonly device = signal<Device>('iphone');
  /** How the user calls this device. */
  readonly deviceName = computed(() => (this.device() === 'ipad' ? 'iPad' : 'iPhone'));
  readonly siblingName = computed(() => (this.device() === 'ipad' ? 'iPhone' : 'iPad'));

  /** Undefined until it is known. Null if none was chosen. */
  readonly folderName = signal<string | null | undefined>(undefined);
  readonly copiedAt = signal<string | null>(null);
  readonly pending = signal(false);
  /** Why the last copy could not be saved. */
  readonly failure = signal<string | null>(null);
  /** Why the progress of another device could not be merged when opening the app. */
  readonly mergeFailure = signal<string | null>(null);

  constructor() {
    // iOS may close the app at any time after leaving it. What is not copied by
    // then is copied the next time it opens.
    document.addEventListener('visibilitychange', () => {
      void (document.hidden ? this.copyIfPending() : this.mergeIfNew());
    });
    void this.refresh().then(() => this.mergeIfNew());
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

  /** Joins the progress of the other devices, and takes the questions of the Mac. */
  async merge(): Promise<Merged> {
    const result = await this.backup.merge();
    this.mergeFailure.set(result.problem);
    await this.copyIfPending();
    return result;
  }

  /** On its own, if another device left a new copy. Without connection it can wait. */
  private async mergeIfNew(): Promise<void> {
    try {
      const result = this.folderName() ? await this.backup.merge(true) : null;
      this.mergeFailure.set(result?.problem ?? null);
      if (result?.changed) {
        this.toast.info(describeMerge(result));
        await this.showChanges();
      }
    } catch (error) {
      console.error(error);
      this.mergeFailure.set(message(error));
    }
    await this.copyIfPending();
  }

  /** Opens the page again, with the new data. Never during a test. */
  private async showChanges(): Promise<void> {
    await this.auth.update({});
    const { url, routeReuseStrategy: strategy } = this.router;
    if (/^\/test\/[^/]+$/.test(url)) return;
    const reuse = strategy.shouldReuseRoute;
    strategy.shouldReuseRoute = () => false;
    try {
      await this.router.navigateByUrl(url, { onSameUrlNavigation: 'reload', replaceUrl: true });
    } finally {
      strategy.shouldReuseRoute = reuse;
    }
  }

  private async refresh(): Promise<void> {
    try {
      this.device.set(await folder.device());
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

export function describeMerge({ changed, tests, questions }: Merged): string {
  if (!changed) return 'Ya tenías todo lo de tus otros dispositivos.';
  const news = [
    tests > 0 && (tests === 1 ? '1 test nuevo' : `${tests} tests nuevos`),
    questions > 0 && (questions === 1 ? '1 pregunta nueva' : `${questions} preguntas nuevas`),
  ].filter(Boolean);
  return news.length > 0 ? `Avances combinados: ${news.join(' y ')}.` : 'Avances combinados.';
}

/** Errors of the plugins and of the engine, already in Spanish. */
export function message(error: unknown): string {
  return (error as { message?: string } | null)?.message ?? 'Algo ha fallado. Inténtalo de nuevo.';
}

export function wasCancelled(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'CANCELED';
}
