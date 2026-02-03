import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { ApprovalRequest } from '../entities/approval-request.entity';
import { ToolCall } from '../entities/tool-call.entity';
import { ApprovalStatus, ToolCallStatus } from '../common/types/enums';

@Injectable()
export class ApprovalExpiryJob {
  private readonly logger = new Logger(ApprovalExpiryJob.name);

  constructor(
    @InjectRepository(ApprovalRequest)
    private approvalRepository: Repository<ApprovalRequest>,
    @InjectRepository(ToolCall)
    private toolCallRepository: Repository<ToolCall>,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async handleApprovalExpiry() {
    this.logger.log('Checking for expired approval requests...');

    const now = new Date();

    try {
      // Find expired pending approvals
      const expiredApprovals = await this.approvalRepository.find({
        where: {
          status: ApprovalStatus.PENDING,
          expiresAt: LessThan(now),
        },
      });

      if (expiredApprovals.length === 0) {
        this.logger.debug('No expired approvals found');
        return;
      }

      // Update approval status and related tool calls
      for (const approval of expiredApprovals) {
        approval.status = ApprovalStatus.EXPIRED;
        await this.approvalRepository.save(approval);

        // Update tool call status
        await this.toolCallRepository.update(approval.toolCallId, {
          status: ToolCallStatus.FAILED,
          errorJson: { message: 'Approval request expired' },
          endedAt: now,
        });
      }

      this.logger.log(`Expired ${expiredApprovals.length} approval requests`);
    } catch (error) {
      this.logger.error(`Approval expiry job failed: ${error.message}`);
    }
  }
}
