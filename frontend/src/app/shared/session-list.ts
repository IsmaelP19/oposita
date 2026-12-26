import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { percent } from '../core/labels';
import type { SessionMode, SessionSummary } from '../core/models';
import { Icon, type IconName } from './icon';

const MODE_ICONS: Record<SessionMode, IconName> = {
  TOPICS: 'practice',
  RANDOM: 'shuffle',
  EXAM: 'exam',
  REVIEW: 'review',
  BOOKMARKS: 'bookmark',
  CASE: 'sheet',
  INITIAL: 'stats',
};

@Component({
  selector: 'app-session-list',
  imports: [DatePipe, DecimalPipe, Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="divide-y divide-line">
      @for (session of sessions(); track session.id) {
        <li>
          <a
            class="-mx-2 flex min-h-16 items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-raised"
            [routerLink]="
              session.status === 'IN_PROGRESS'
                ? ['/test', session.id]
                : ['/test', session.id, 'resultado']
            "
          >
            <span
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-raised text-muted"
            >
              <app-icon [name]="icons[session.mode]" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate font-semibold">{{ session.title }}</span>
              <span class="block text-sm text-muted">
                {{ session.finishedAt ?? session.startedAt | date: 'd MMM, HH:mm' }} ·
                {{ session.totalQuestions }} preg.
              </span>
            </span>
            <span class="text-right">
              @switch (session.status) {
                @case ('IN_PROGRESS') {
                  <span class="tag tag-brand">En curso</span>
                }
                @case ('ABANDONED') {
                  <span class="tag">Abandonado</span>
                }
                @default {
                  @if (session.score !== null) {
                    <span class="tabular block font-display text-lg font-bold">
                      {{ session.score | number: '1.2-2' }}
                    </span>
                    <span class="tag" [class]="session.passed ? 'tag-good' : 'tag-bad'">
                      {{ session.passed ? 'Aprobado' : 'Suspenso' }}
                    </span>
                  } @else {
                    <span class="tabular block font-display text-lg font-bold">
                      {{ accuracy(session) }}
                    </span>
                    <span class="text-xs text-muted">aciertos</span>
                  }
                }
              }
            </span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class SessionList {
  readonly sessions = input.required<SessionSummary[]>();
  protected readonly icons = MODE_ICONS;

  protected accuracy(session: SessionSummary): string {
    const value = percent(session.correctCount, session.correctCount + session.wrongCount);
    return value === null ? '—' : `${value} %`;
  }
}
