import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, type Type } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import type { Study, TopicProgress } from '../core/models';

/** A page on its own, with the user signed in and the API answered by the test. */
export class PageHarness<T> {
  readonly http: HttpTestingController;
  readonly navigate: ReturnType<typeof vi.spyOn>;
  private readonly fixture: ComponentFixture<T>;

  constructor(page: Type<T>, inputs: Record<string, unknown> = {}, isAdmin = true) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { oppositionId: signal('o1'), isAdmin: signal(isAdmin), user: signal(null) },
        },
      ],
    });
    this.http = TestBed.inject(HttpTestingController);
    this.navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    this.fixture = TestBed.createComponent(page);
    for (const [name, value] of Object.entries(inputs)) {
      this.fixture.componentRef.setInput(name, value);
    }
    this.fixture.detectChanges();
  }

  get element(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  get text(): string {
    return this.element.textContent.replace(/\s+/g, ' ');
  }

  async settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    this.fixture.detectChanges();
  }

  async respond(url: string, body: object): Promise<void> {
    this.http.expectOne(url).flush(body);
    await this.settle();
  }

  button(name: string): HTMLButtonElement {
    const found = [...this.element.querySelectorAll('button')].find(
      (item) =>
        item.getAttribute('aria-label') === name ||
        item.textContent.replace(/\s+/g, ' ').trim() === name,
    );
    if (!found) throw new Error(`No button "${name}"`);
    return found;
  }

  async click(name: string): Promise<void> {
    this.button(name).click();
    await this.settle();
  }

  /** The test that was asked for. */
  async startedTest(): Promise<unknown> {
    const { request, flush } = this.takeStart();
    flush();
    await this.settle();
    expect(this.navigate).toHaveBeenCalledWith(['/test', 's1']);
    return request.body;
  }

  private takeStart() {
    const call = this.http.expectOne('/api/sessions');
    return { request: call.request, flush: () => call.flush({ id: 's1' }) };
  }
}

export function topic(number: number, data: Partial<TopicProgress> = {}): TopicProgress {
  return {
    id: `t${number}`,
    number,
    title: `Título ${number}`,
    questionCount: 12,
    newCount: 12,
    correctCount: 0,
    failedCount: 0,
    consolidatedCount: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    ...data,
  } as TopicProgress;
}

export function study(data: Partial<Study> = {}): Study {
  return {
    opposition: {
      id: 'o1',
      name: 'Técnico',
      organization: 'Ayuntamiento',
      year: 2026,
      officialReference: null,
      officialUrl: null,
    },
    topics: [topic(1), topic(2, { questionCount: 3, newCount: 1 }), topic(3, { questionCount: 0 })],
    cases: [],
    bookmarkedCount: 0,
    consolidationStreak: 3,
    availableByType: { THEORETICAL: 40, PRACTICAL: 10 },
    exams: [
      {
        id: 'e1',
        name: 'Examen',
        durationMinutes: null,
        maxScore: 10,
        passScore: 5,
        penaltyNumerator: 1,
        penaltyDenominator: 3,
        sections: [
          { name: 'Teoría', questionType: 'THEORETICAL', questionCount: 40 },
          { name: 'Práctica', questionType: 'PRACTICAL', questionCount: 10 },
        ],
      },
    ],
    ...data,
  } as Study;
}
