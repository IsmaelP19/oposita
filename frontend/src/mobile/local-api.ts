import { HttpErrorResponse, type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { BackupService } from './backup.service';

/** After these, a copy is worth it. The rest waits until the app is left. */
const MILESTONES = [
  /^POST .*\/(finish|abandon)$/,
  /^DELETE .*\/progress$/,
  /^(PUT|DELETE) .*\/exam-date$/,
  // Asked for at the end of a deck of cards.
  /^GET .*\/cards$/,
];

/** Answers the requests of the pages inside the iPhone, without a server. */
export const localApi: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) return next(request);
  const backup = inject(BackupService);
  const { method, url, urlWithParams, body } = request;

  async function answer() {
    if (method === 'DELETE' && url.endsWith('/progress')) await backup.keepCurrent();
    const reply = await backup.engine.handle(method, urlWithParams, body);
    if (reply.status < 400 && MILESTONES.some((path) => path.test(`${method} ${url}`))) {
      void backup.copyIfPending();
    }
    return reply;
  }
  return from(answer()).pipe(
    switchMap(({ status, body: error }) => {
      if (status >= 400) throw new HttpErrorResponse({ status, url, error });
      return [new HttpResponse({ status, url, body: error })];
    }),
  );
};
