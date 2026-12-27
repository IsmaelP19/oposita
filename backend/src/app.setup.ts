import { ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import helmet from 'helmet';
import { AppError } from './common/app-error.js';
import { ErrorFilter } from './common/error.filter.js';

function fieldNames(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;
    return error.children?.length ? fieldNames(error.children, path) : [path];
  });
}

/** HTTP configuration shared by the server and the integration tests. */
export function configureApp(app: NestExpressApplication): void {
  // Nginx is the only proxy in front of the API.
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api');
  // Nginx decides on HSTS, because only it knows whether there is TLS.
  app.use(helmet({ strictTransportSecurity: false }));
  app.use(cookieParser());
  // A copy has every test ever done. It goes first, so that the general limit
  // does not see it.
  app.use('/api/copy', json({ limit: '64mb' }));
  // Import files travel as JSON. Nginx applies the same limit.
  app.useBodyParser('json', { limit: '6mb' });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) =>
        AppError.badRequest(
          'VALIDATION_ERROR',
          'Hay datos que no son válidos. Revísalos e inténtalo de nuevo.',
          fieldNames(errors),
        ),
    }),
  );
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
}
