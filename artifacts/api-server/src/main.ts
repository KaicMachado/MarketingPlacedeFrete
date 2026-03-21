import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });

  app.enableCors();
  app.setGlobalPrefix('api');

  const port = Number(process.env['PORT'] ?? 3000);
  if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT: "${process.env['PORT']}"`);

  await app.listen(port);
  console.log(`[NestJS] Server listening on port ${port}`);
}

bootstrap();
