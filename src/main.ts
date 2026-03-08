import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);

  const config = new DocumentBuilder()
    .setTitle('SmartJobMatch')
    .setDescription('The SmartJobMatch API description')
    .setVersion('0.1')
    .addBearerAuth()
    .addServer('/api/v1')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/v1', app, document);

  app.setGlobalPrefix('api/v1', {
    exclude: ['uploads/(.*)'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();

  // 2. ตั้งค่าให้โฟลเดอร์ 'uploads' ทำหน้าที่เป็น Static Directory
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/', // กำหนด prefix เพื่อให้ URL ดูเป็นระเบียบ
  });

  app.enableCors({
    origin: '*', // or ['http://localhost:5173', ...] if you host a real frontend
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
  });

  const port = configService.get<number>('PORT') ?? 3000;

  await app.listen(port);

  console.log(`🚀 Server running on http://localhost:${port}`);
}

bootstrap();
