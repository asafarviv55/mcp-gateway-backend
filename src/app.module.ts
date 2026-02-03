import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';

import configuration from './config/configuration';
import { getDatabaseConfig } from './config/database.config';

// Common
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';

// Modules
import { AuthModule } from './modules/auth/auth.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { UsersModule } from './modules/users/users.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { ConnectionsModule } from './modules/connections/connections.module';
import { PoliciesModule } from './modules/policies/policies.module';
import { ToolsModule } from './modules/tools/tools.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { AuditModule } from './modules/audit/audit.module';
import { RedactionModule } from './modules/redaction/redaction.module';

// Adapters
import { AdaptersModule } from './adapters/adapters.module';

// Jobs
import { DiscoveryJob } from './jobs/discovery.job';
import { RetentionJob } from './jobs/retention.job';
import { ApprovalExpiryJob } from './jobs/approval-expiry.job';

// Entities for guards and jobs
import { ApiKey } from './entities/api-key.entity';
import { Membership } from './entities/membership.entity';
import { Connection } from './entities/connection.entity';
import { ToolCatalog } from './entities/tool-catalog.entity';
import { ResourceCatalog } from './entities/resource-catalog.entity';
import { ToolCall } from './entities/tool-call.entity';
import { ApprovalRequest } from './entities/approval-request.entity';

@Module({
  imports: [
    // Config
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),

    // Database
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: getDatabaseConfig,
      inject: [ConfigService],
    }),

    // For guards and jobs that need these entities
    TypeOrmModule.forFeature([
      ApiKey,
      Membership,
      Connection,
      ToolCatalog,
      ResourceCatalog,
      ToolCall,
      ApprovalRequest,
    ]),

    // Redis & BullMQ
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        redis: {
          host: configService.get<string>('redis.host'),
          port: configService.get<number>('redis.port'),
          password: configService.get<string>('redis.password') || undefined,
        },
      }),
      inject: [ConfigService],
    }),

    // Scheduler
    ScheduleModule.forRoot(),

    // Feature Modules
    AuthModule,
    TenantsModule,
    UsersModule,
    ProjectsModule,
    ConnectionsModule,
    PoliciesModule,
    ToolsModule,
    ApprovalsModule,
    AuditModule,
    RedactionModule,
    AdaptersModule,
  ],
  providers: [
    // Global interceptors & filters
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },

    // Background jobs
    DiscoveryJob,
    RetentionJob,
    ApprovalExpiryJob,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
