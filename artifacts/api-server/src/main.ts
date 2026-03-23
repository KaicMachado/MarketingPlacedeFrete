import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { AppModule } from './app.module.js';
import { join } from 'path';
import { mkdirSync } from 'fs';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] });

  const uploadsDir = join(process.cwd(), 'uploads');
  mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/api/uploads' });

  app.enableCors({ origin: '*', credentials: true });
  app.setGlobalPrefix('api', { exclude: ['/api/uploads/*path', '/api/healthz'] });
  app.useWebSocketAdapter(new IoAdapter(app));

  const port = Number(process.env['PORT'] ?? 3000);
  if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT: "${process.env['PORT']}"`);

  await app.listen(port);
  console.log(`[NestJS] Server listening on port ${port}`);
}

bootstrap();
