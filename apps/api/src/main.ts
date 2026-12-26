import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';
import { configureApp } from './configure-app.js';

const app = await NestFactory.create(AppModule);

configureApp(app);
app.enableShutdownHooks();

await app.listen(app.get<Env>(ENV).API_PORT);
