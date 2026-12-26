import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

const app = await NestFactory.create(AppModule);
const env = app.get<Env>(ENV);

app.enableCors({ origin: env.WEB_ORIGIN, credentials: true });
app.enableShutdownHooks();

await app.listen(env.API_PORT);
