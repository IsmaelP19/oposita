import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  input,
  viewChild,
} from '@angular/core';

/** `if (await dialog.ask()) …`. Escape and the backdrop count as "no". */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="modal"
      aria-labelledby="confirm-title"
      (close)="settle(dialog.returnValue === 'yes')"
      (click)="$event.target === dialog && dialog.close('no')"
    >
      <h2 id="confirm-title" class="text-xl">{{ heading() }}</h2>
      <div class="mt-2 text-muted"><ng-content /></div>
      <div class="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" class="btn btn-secondary" (click)="dialog.close('no')">
          {{ cancelLabel() }}
        </button>
        <button
          type="button"
          class="btn"
          [class]="danger() ? 'bg-bad-ink text-surface' : 'btn-primary'"
          (click)="dialog.close('yes')"
        >
          {{ confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
})
export class ConfirmDialog {
  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input('Cancelar');
  readonly danger = input(false);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private resolve: ((confirmed: boolean) => void) | null = null;

  ask(): Promise<boolean> {
    const dialog = this.dialog().nativeElement;
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((resolve) => (this.resolve = resolve));
  }

  protected settle(confirmed: boolean): void {
    this.resolve?.(confirmed);
    this.resolve = null;
  }
}
