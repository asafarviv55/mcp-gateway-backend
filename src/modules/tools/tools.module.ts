import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ToolCatalog } from '../../entities/tool-catalog.entity';
import { ResourceCatalog } from '../../entities/resource-catalog.entity';
import { ToolCall } from '../../entities/tool-call.entity';
import { Connection } from '../../entities/connection.entity';
import { Membership } from '../../entities/membership.entity';
import { ApprovalRequest } from '../../entities/approval-request.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import { RedactionProfile } from '../../entities/redaction-profile.entity';
import { RedactionAppliedLog } from '../../entities/redaction-applied-log.entity';
import { ToolsService } from './tools.service';
import { InvokeService } from './invoke.service';
import { ToolsController } from './tools.controller';
import { AdaptersModule } from '../../adapters/adapters.module';
import { PoliciesModule } from '../policies/policies.module';
import { RedactionModule } from '../redaction/redaction.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ToolCatalog,
      ResourceCatalog,
      ToolCall,
      Connection,
      Membership,
      ApprovalRequest,
      AuditLog,
      RedactionProfile,
      RedactionAppliedLog,
    ]),
    AdaptersModule,
    PoliciesModule,
    RedactionModule,
    AuditModule,
  ],
  controllers: [ToolsController],
  providers: [ToolsService, InvokeService],
  exports: [ToolsService, InvokeService],
})
export class ToolsModule {}
