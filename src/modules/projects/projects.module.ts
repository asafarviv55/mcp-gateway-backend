import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Project } from '../../entities/project.entity';
import { ApiKey } from '../../entities/api-key.entity';
import { Membership } from '../../entities/membership.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import { ProjectsService } from './projects.service';
import { ProjectsController, ApiKeysController } from './projects.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Project, ApiKey, Membership, AuditLog]),
    AuditModule,
  ],
  controllers: [ProjectsController, ApiKeysController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
