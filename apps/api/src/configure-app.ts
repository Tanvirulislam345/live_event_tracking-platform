import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

/** `rawBody` keeps the exact bytes of a request, which the webhook signature is made from. */
export const APP_OPTIONS = { rawBody: true };

/** Settings shared by the real server and the tests, so both behave the same. */
export function configureApp(app: INestApplication): void {
  const { WEB_ORIGIN } = app.get<Env>(ENV);

  app.enableCors({ origin: WEB_ORIGIN, credentials: true });
  // Checks every input that names a schema, for example @Body({ schema: loginSchema }).
  app.useGlobalPipes(new StandardSchemaValidationPipe());
}
