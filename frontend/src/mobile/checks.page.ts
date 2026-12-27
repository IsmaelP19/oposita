import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../app/core/auth.service';
import { toApiError } from '../app/core/errors';
import { database, folder } from './native';

type State = 'waiting' | 'ok' | 'failed';

interface Check {
  state: State;
  text: string;
}

const FROM_MAC = 'prueba-mac.json';
const FROM_PHONE = 'prueba-iphone.json';
const COPY = 'oposita-mac.json';

/** What can only be known on a real iPhone. Runs every time the app opens. */
@Component({
  selector: 'app-checks-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-xl px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-10">
      <h1 class="page-title">Prueba de Oposita</h1>
      <p class="mt-2 text-muted">
        Aplicación en pruebas. Lo que hagas aquí no cambia nada en el Mac.
      </p>

      <section class="card mt-5">
        <h2 class="text-xl">1. Datos guardados</h2>
        <p class="mt-2">{{ mark(saved()) }} {{ saved().text }}</p>
      </section>

      <section class="card mt-4">
        <h2 class="text-xl">2. Carpeta de iCloud</h2>
        <p class="mt-2">{{ mark(chosen()) }} {{ chosen().text }}</p>
        <p class="mt-2">{{ mark(reading()) }} {{ reading().text }}</p>
        <p class="mt-2">{{ mark(writing()) }} {{ writing().text }}</p>
        <button
          type="button"
          class="btn btn-secondary mt-4 w-full"
          [disabled]="busy()"
          (click)="pick()"
        >
          Elegir carpeta
        </button>
      </section>

      <section class="card mt-4">
        <h2 class="text-xl">3. Copia del Mac</h2>
        <p class="mt-2">{{ mark(loaded()) }} {{ loaded().text }}</p>
        <button
          type="button"
          class="btn btn-secondary mt-4 w-full"
          [disabled]="busy() || chosen().state !== 'ok'"
          (click)="load()"
        >
          Cargar la copia
        </button>
        <p class="mt-2 text-sm text-muted">Sustituye lo que haya en esta aplicación.</p>
      </section>

      <section class="card mt-4">
        <h2 class="text-xl">4. Pantallas</h2>
        <p class="mt-2">Con la copia cargada, estudia sin conexión y sin el Mac.</p>
        <a routerLink="/" class="btn btn-primary mt-4 w-full">Abrir Oposita</a>
      </section>
    </main>
  `,
})
export class ChecksPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  protected readonly saved = signal<Check>({ state: 'waiting', text: 'Comprobando…' });
  protected readonly chosen = signal<Check>({ state: 'waiting', text: 'Comprobando…' });
  protected readonly reading = signal<Check>({ state: 'waiting', text: 'Leer un archivo del Mac' });
  protected readonly writing = signal<Check>({ state: 'waiting', text: 'Guardar un archivo' });
  protected readonly loaded = signal<Check>({
    state: 'waiting',
    text: `Preguntas y progreso de ${COPY}`,
  });
  protected readonly busy = signal(false);

  constructor() {
    void this.checkDatabase();
    void this.checkFolder();
  }

  protected mark({ state }: Check): string {
    return { waiting: '○', ok: '✓', failed: '✗' }[state];
  }

  protected async pick(): Promise<void> {
    this.busy.set(true);
    try {
      await folder.pick();
      await this.checkFolder();
    } catch (error) {
      this.chosen.set({ state: 'failed', text: message(error) });
    } finally {
      this.busy.set(false);
    }
  }

  protected async load(): Promise<void> {
    this.busy.set(true);
    this.loaded.set({ state: 'waiting', text: 'Cargando…' });
    try {
      const copy: unknown = JSON.parse(await folder.read(COPY));
      const { questions, sessions } = await firstValueFrom(
        this.http.post<{ questions: number; sessions: number }>('/api/copy', copy),
      );
      // The app may have opened without any opposition.
      this.auth.clear();
      this.loaded.set({
        state: 'ok',
        text: `${questions} preguntas y ${sessions} tests cargados.`,
      });
    } catch (error) {
      const text = error instanceof HttpErrorResponse ? toApiError(error).message : message(error);
      this.loaded.set({ state: 'failed', text });
    } finally {
      this.busy.set(false);
    }
  }

  /** Every launch adds a row, so older rows prove that the data survived. */
  private async checkDatabase(): Promise<void> {
    try {
      await database.run('CREATE TABLE IF NOT EXISTS launch (at TEXT NOT NULL)');
      await database.run('INSERT INTO launch (at) VALUES (?)', [new Date().toISOString()]);
      const [row] = await database.run('SELECT count(*) AS total, min(at) AS first FROM launch');
      const first = new Date(String(row['first'])).toLocaleString('es');
      this.saved.set({
        state: 'ok',
        text: `Aperturas guardadas: ${row['total']}. La primera, el ${first}.`,
      });
    } catch (error) {
      this.saved.set({ state: 'failed', text: message(error) });
    }
  }

  private async checkFolder(): Promise<void> {
    try {
      const { name } = await folder.status();
      if (!name) {
        this.chosen.set({ state: 'waiting', text: 'Todavía no has elegido una carpeta.' });
        return;
      }
      this.chosen.set({ state: 'ok', text: `Carpeta: ${name}` });
    } catch (error) {
      this.chosen.set({ state: 'failed', text: message(error) });
      return;
    }
    try {
      const { mensaje } = JSON.parse(await folder.read(FROM_MAC)) as { mensaje: string };
      this.reading.set({ state: 'ok', text: `Leído del Mac: ${mensaje}` });
    } catch (error) {
      this.reading.set({ state: 'failed', text: `${FROM_MAC}: ${message(error)}` });
    }
    try {
      const text = JSON.stringify({ escritoEl: new Date().toISOString() });
      await folder.write(FROM_PHONE, text);
      if ((await folder.read(FROM_PHONE)) !== text) throw new Error('No coincide lo guardado.');
      this.writing.set({ state: 'ok', text: `Guardado en ${FROM_PHONE}` });
    } catch (error) {
      this.writing.set({ state: 'failed', text: `${FROM_PHONE}: ${message(error)}` });
    }
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String((error as { message?: string })?.message);
}
