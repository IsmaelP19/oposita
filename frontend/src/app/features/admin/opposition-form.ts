import { ChangeDetectionStrategy, Component, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { OppositionData } from '../../core/models';

const EMPTY: OppositionData = {
  slug: '',
  name: '',
  organization: '',
  year: new Date().getFullYear(),
  group: null,
  description: null,
  officialReference: null,
  officialUrl: null,
  optionsPerQuestion: 3,
  isPublished: true,
};

@Component({
  selector: 'app-opposition-form',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let data = form();
    <form #f="ngForm" class="card space-y-4" (ngSubmit)="f.valid && save.emit(form())">
      <div>
        <label class="label" for="name">Nombre</label>
        <input
          id="name"
          name="name"
          class="field"
          required
          minlength="3"
          maxlength="200"
          placeholder="Técnico Informático"
          [ngModel]="data.name"
          (ngModelChange)="set({ name: $event })"
        />
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_8rem_8rem]">
        <div>
          <label class="label" for="organization">Organismo</label>
          <input
            id="organization"
            name="organization"
            class="field"
            required
            minlength="2"
            maxlength="200"
            [ngModel]="data.organization"
            (ngModelChange)="set({ organization: $event })"
          />
        </div>
        <div>
          <label class="label" for="year">Año</label>
          <input
            id="year"
            name="year"
            type="number"
            class="field"
            required
            min="2000"
            max="2100"
            [ngModel]="data.year"
            (ngModelChange)="set({ year: $event })"
          />
        </div>
        <div>
          <label class="label" for="group">Grupo</label>
          <input
            id="group"
            name="group"
            class="field"
            maxlength="40"
            placeholder="A1"
            [ngModel]="data.group"
            (ngModelChange)="set({ group: $event })"
          />
        </div>
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_12rem]">
        <div>
          <label class="label" for="slug">Identificador</label>
          <input
            id="slug"
            name="slug"
            class="field"
            required
            maxlength="80"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            autocapitalize="none"
            placeholder="mairena-informatica-2026"
            [ngModel]="data.slug"
            (ngModelChange)="set({ slug: $event })"
          />
          <p class="hint">
            Minúsculas, números y guiones. Los archivos de importación lo usan como
            «oppositionSlug».
          </p>
        </div>
        <div>
          <label class="label" for="options">Opciones por pregunta</label>
          <input
            id="options"
            name="options"
            type="number"
            class="field"
            required
            min="2"
            max="6"
            [ngModel]="data.optionsPerQuestion"
            (ngModelChange)="set({ optionsPerQuestion: $event })"
          />
        </div>
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label class="label" for="reference">Referencia oficial</label>
          <input
            id="reference"
            name="reference"
            class="field"
            maxlength="100"
            [ngModel]="data.officialReference"
            (ngModelChange)="set({ officialReference: $event })"
          />
        </div>
        <div>
          <label class="label" for="url">Enlace a las bases</label>
          <input
            id="url"
            name="url"
            type="url"
            class="field"
            maxlength="1000"
            [ngModel]="data.officialUrl"
            (ngModelChange)="set({ officialUrl: $event })"
          />
        </div>
      </div>
      <div>
        <label class="label" for="description">Descripción</label>
        <textarea
          id="description"
          name="description"
          class="field"
          rows="3"
          maxlength="2000"
          [ngModel]="data.description"
          (ngModelChange)="set({ description: $event })"
        ></textarea>
      </div>
      <label class="flex min-h-8 items-center gap-3">
        <input
          type="checkbox"
          name="published"
          class="check"
          [ngModel]="data.isPublished"
          (ngModelChange)="set({ isPublished: $event })"
        />
        Visible para todos los usuarios
      </label>
      @if (error()) {
        <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ error() }}</p>
      }
      <button type="submit" class="btn btn-primary" [disabled]="busy() || f.invalid">
        {{ busy() ? 'Guardando…' : submitLabel() }}
      </button>
    </form>
  `,
})
export class OppositionForm {
  readonly initial = input<OppositionData>(EMPTY);
  readonly submitLabel = input.required<string>();
  readonly busy = input(false);
  readonly error = input('');
  readonly save = output<OppositionData>();

  /** Keeps only the editable fields, since the API rejects unknown ones. */
  protected readonly form = linkedSignal<OppositionData>(() => {
    const initial = this.initial();
    return {
      slug: initial.slug,
      name: initial.name,
      organization: initial.organization,
      year: initial.year,
      group: initial.group,
      description: initial.description,
      officialReference: initial.officialReference,
      officialUrl: initial.officialUrl,
      optionsPerQuestion: initial.optionsPerQuestion,
      isPublished: initial.isPublished,
    };
  });

  protected set(changes: Partial<OppositionData>): void {
    this.form.update((form) => ({ ...form, ...changes }));
  }
}
