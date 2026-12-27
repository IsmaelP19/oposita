import { HttpErrorResponse, type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { from, map } from 'rxjs';
import { LocalEngine } from '../../../backend/src/local/engine';
import { database } from './native';

const engine = new LocalEngine(database);

/** Answers the requests of the pages inside the iPhone, without a server. */
export const localApi: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) return next(request);
  const { method, urlWithParams: url } = request;
  return from(engine.handle(method, url, request.body)).pipe(
    map(({ status, body }) => {
      if (status >= 400) throw new HttpErrorResponse({ status, url, error: body });
      return new HttpResponse({ status, url, body });
    }),
  );
};
