import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApprovalRequest } from '../../entities/approval-request.entity';
import { ApprovalDecision } from '../../entities/approval-decision.entity';
import { ToolCall } from '../../entities/tool-call.entity';
import { Connection } from '../../entities/connection.entity';
import { Membership } from '../../entities/membership.entity';
import { ApprovalsService } from './approvals.service';
import { ApprovalsController } from './approvals.controller';
import { AdaptersModule } from '../../adapters/adapters.module';
import { AuditModule } from '../audit/audit.module';
import { RedactionModule } from '../redaction/redaction.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApprovalRequest,
      ApprovalDecision,
      ToolCall,
      Connection,
      Membership,
    ]),
    AdaptersModule,
    AuditModule,
    RedactionModule,
  ],
  controllers: [ApprovalsController],
  providers: [ApprovalsService],
  exports: [ApprovalsService],
})
export class ApprovalsModule {}
