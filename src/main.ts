import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('port', 3301);
  const frontendUrl = configService.get<string>('frontendUrl', 'http://localhost:3300');
  const nodeEnv = configService.get<string>('nodeEnv', 'development');

  // Security
  app.use(helmet());

  // CORS
  app.enableCors({
    origin: frontendUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-API-Key',
      'X-Tenant-Id',
      'X-Correlation-Id',
    ],
  });

  // Cookie parser
  app.use(cookieParser());

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('MCP Gateway API')
      .setDescription('MCP Gateway & Governance API Documentation')
      .setVersion('1.0')
      .addBearerAuth()
      .addApiKey(
        { type: 'apiKey', name: 'X-API-Key', in: 'header' },
        'api-key',
      )
      .addTag('auth', 'Authentication endpoints')
      .addTag('tenants', 'Tenant management')
      .addTag('users', 'User and membership management')
      .addTag('projects', 'Project management')
      .addTag('connections', 'MCP connection management')
      .addTag('policies', 'Policy engine and rules')
      .addTag('tools', 'Tool catalog and invocation')
      .addTag('approvals', 'Approval workflow')
      .addTag('audit', 'Audit logs')
      .addTag('redaction', 'Redaction profiles')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });

    logger.log(`Swagger documentation available at http://localhost:${port}/api`);
  }

  await app.listen(port);
  logger.log(`MCP Gateway Backend running on http://localhost:${port}`);
  logger.log(`Environment: ${nodeEnv}`);
  logger.log(`Frontend URL: ${frontendUrl}`);
}

bootstrap();
