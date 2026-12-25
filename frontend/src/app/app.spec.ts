import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { App } from './app';
import { ToastService } from './core/toast.service';

describe('App', () => {
  beforeEach(() => {
    window.matchMedia ??= () =>
      ({ matches: false, addEventListener: () => undefined }) as unknown as MediaQueryList;
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideServiceWorker('', { enabled: false })],
    });
  });

  it('announces toasts and lets the user dismiss them', async () => {
    const fixture = TestBed.createComponent(App);
    const element = fixture.nativeElement as HTMLElement;
    TestBed.inject(ToastService).error('Sin conexión');
    await fixture.whenStable();
    expect(element.querySelector('[aria-live]')?.textContent).toContain('Sin conexión');
    element.querySelector<HTMLButtonElement>('[aria-label="Cerrar aviso"]')?.click();
    await fixture.whenStable();
    expect(element.textContent).not.toContain('Sin conexión');
  });
});
