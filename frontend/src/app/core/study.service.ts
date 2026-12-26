import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { toApiError } from './errors';
import type { CreateSession, Session } from './models';
import { ToastService } from './toast.service';

/** Questions of each review test. */
export const REVIEW_TEST_SIZE = 20;
const TOPIC_TEST_SIZE = 10;

/** Actions on tests and bookmarks shared by several pages. */
@Injectable({ providedIn: 'root' })
export class StudyService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly starting = signal(false);

  /** Creates a test and opens it. */
  async start(options: Omit<CreateSession, 'oppositionId'>): Promise<void> {
    const oppositionId = this.auth.oppositionId();
    if (!oppositionId || this.starting()) return;
    this.starting.set(true);
    try {
      const session = await firstValueFrom(
        this.http.post<Session>('/api/sessions', { oppositionId, ...options }),
      );
      await this.router.navigate(['/test', session.id]);
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.starting.set(false);
    }
  }

  review(): Promise<void> {
    return this.start({ mode: 'REVIEW', questionCount: REVIEW_TEST_SIZE });
  }

  /** Short test of one topic. */
  topicTest(topicId: string): Promise<void> {
    return this.start({
      mode: 'TOPICS',
      topicIds: [topicId],
      questionCount: TOPIC_TEST_SIZE,
    });
  }

  /** Returns the resulting state, unchanged if the request fails. */
  async toggleBookmark(questionId: string, bookmarked: boolean): Promise<boolean> {
    const url = `/api/bookmarks/${questionId}`;
    try {
      await firstValueFrom(bookmarked ? this.http.delete<void>(url) : this.http.put<void>(url, {}));
      return !bookmarked;
    } catch (error) {
      this.toast.error(toApiError(error).message);
      return bookmarked;
    }
  }
}
