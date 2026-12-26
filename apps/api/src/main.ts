import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';
import { APP_OPTIONS, configureApp } from './configure-app.js';

const app = await NestFactory.create(AppModule, APP_OPTIONS);

configureApp(app);
app.enableShutdownHooks();

await app.listen(app.get<Env>(ENV).API_PORT);
