import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { TSKVLogger } from './logger/tskv.logger';
import { DevLogger } from './logger/dev.logger';
import { JsonLogger } from './logger/json.logger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const loggers = { dev: DevLogger, json: JsonLogger, tskv: TSKVLogger };
  const format = process.env.LOG_FORMAT;
  const Logger =
    format === 'dev' || format === 'json' ? loggers[format] : loggers.tskv;
  app.useLogger(new Logger());
  app.setGlobalPrefix('api/afisha');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const config = new DocumentBuilder()
    .setTitle('Film API')
    .setDescription('API афиши: фильмы, расписание сеансов и заказ билетов')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  // UI: /api/docs, JSON-схема (для Postman): /api/docs-json
  SwaggerModule.setup('/api/docs', app, document);

  await app.listen(3000);
}
bootstrap();
