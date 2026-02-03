import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApprovalRequest } from '../../entities/approval-request.entity';
import { ApprovalDecision } from '../../entities/approval-decision.entity';
import { ToolCall } from '../../entities/tool-call.entity';
import { Connection } from '../../entities/connection.entity';
import { Membership } from '../../entities/membership.entity';
import { AdapterService } from '../../adapters/adapter.service';
import { AuditService } from '../audit/audit.service';
import { RedactionService } from '../redaction/redaction.service';
import {
  ApprovalStatus,
  ApprovalDecisionType,
  ToolCallStatus,
  AuditAction,
  MembershipRole,
  hasRole,
} from '../../common/types/enums';

@Injectable()
export class ApprovalsService {
  constructor(
    @InjectRepository(ApprovalRequest)
    private approvalRepository: Repository<ApprovalRequest>,
    @InjectRepository(ApprovalDecision)
    private decisionRepository: Repository<ApprovalDecision>,
    @InjectRepository(ToolCall)
    private toolCallRepository: Repository<ToolCall>,
    @InjectRepository(Connection)
    private connectionRepository: Repository<Connection>,
    @InjectRepository(Membership)
    private membershipRepository: Repository<Membership>,
    private adapterService: AdapterService,
    private auditService: AuditService,
    private redactionService: RedactionService,
  ) {}

  async findAll(
    tenantId: string,
    filters?: {
      status?: ApprovalStatus;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ data: ApprovalRequest[]; total: number }> {
    const query = this.approvalRepository
      .createQueryBuilder('approval')
      .leftJoinAndSelect('approval.toolCall', 'toolCall')
      .leftJoinAndSelect('approval.decisions', 'decisions')
      .where('approval.tenantId = :tenantId', { tenantId });

    if (filters?.status) {
      query.andWhere('approval.status = :status', { status: filters.status });
    }

    const total = await query.getCount();

    query
      .orderBy('approval.createdAt', 'DESC')
      .skip(filters?.offset || 0)
      .take(filters?.limit || 50);

    const data = await query.getMany();

    return { data, total };
  }

  async findOne(id: string, tenantId: string): Promise<ApprovalRequest> {
    const approval = await this.approvalRepository.findOne({
      where: { id, tenantId },
      relations: ['toolCall', 'decisions', 'decisions.user'],
    });

    if (!approval) {
      throw new NotFoundException('Approval request not found');
    }

    return approval;
  }

  async approve(
    id: string,
    tenantId: string,
    userId: string,
    reason?: string,
    correlationId?: string,
  ): Promise<{ approval: ApprovalRequest; executed: boolean; result?: any }> {
    const approval = await this.findOne(id, tenantId);

    if (approval.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException(
        `Cannot approve: request is ${approval.status}`,
      );
    }

    if (approval.expiresAt && new Date() > approval.expiresAt) {
      approval.status = ApprovalStatus.EXPIRED;
      await this.approvalRepository.save(approval);
      throw new BadRequestException('Approval request has expired');
    }

    // Verify user has required role
    const membership = await this.membershipRepository.findOne({
      where: { userId, tenantId },
    });

    if (!membership) {
      throw new ForbiddenException('No membership found');
    }

    if (approval.requiredRoles && approval.requiredRoles.length > 0) {
      const hasRequiredRole = approval.requiredRoles.some((role) =>
        hasRole(membership.role, role as MembershipRole),
      );

      if (!hasRequiredRole) {
        throw new ForbiddenException(
          `Required role: ${approval.requiredRoles.join(' or ')}`,
        );
      }
    }

    // Check if user already voted
    const existingDecision = approval.decisions?.find(
      (d) => d.userId === userId,
    );
    if (existingDecision) {
      throw new BadRequestException('You have already voted on this request');
    }

    // Create decision
    const decision = this.decisionRepository.create({
      requestId: id,
      userId,
      decision: ApprovalDecisionType.APPROVED,
      reason,
    });

    await this.decisionRepository.save(decision);

    // Audit
    await this.auditService.log({
      tenantId,
      actorUserId: userId,
      action: AuditAction.APPROVAL_APPROVE,
      entityType: 'ApprovalRequest',
      entityId: id,
      metaJson: { reason, toolCallId: approval.toolCallId },
      correlationId,
    });

    // Check if threshold met
    const approvalCount =
      (approval.decisions?.filter(
        (d) => d.decision === ApprovalDecisionType.APPROVED,
      ).length || 0) + 1;

    if (approvalCount >= approval.requiredApprovals) {
      // Execute the tool call
      approval.status = ApprovalStatus.APPROVED;
      await this.approvalRepository.save(approval);

      const result = await this.executeApprovedToolCall(
        approval.toolCall,
        correlationId,
      );

      return { approval, executed: true, result };
    }

    return { approval: await this.findOne(id, tenantId), executed: false };
  }

  async reject(
    id: string,
    tenantId: string,
    userId: string,
    reason: string,
    correlationId?: string,
  ): Promise<ApprovalRequest> {
    const approval = await this.findOne(id, tenantId);

    if (approval.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException(
        `Cannot reject: request is ${approval.status}`,
      );
    }

    // Verify user has required role
    const membership = await this.membershipRepository.findOne({
      where: { userId, tenantId },
    });

    if (!membership) {
      throw new ForbiddenException('No membership found');
    }

    if (approval.requiredRoles && approval.requiredRoles.length > 0) {
      const hasRequiredRole = approval.requiredRoles.some((role) =>
        hasRole(membership.role, role as MembershipRole),
      );

      if (!hasRequiredRole) {
        throw new ForbiddenException(
          `Required role: ${approval.requiredRoles.join(' or ')}`,
        );
      }
    }

    // Create rejection decision
    const decision = this.decisionRepository.create({
      requestId: id,
      userId,
      decision: ApprovalDecisionType.REJECTED,
      reason,
    });

    await this.decisionRepository.save(decision);

    // Update approval status
    approval.status = ApprovalStatus.REJECTED;
    await this.approvalRepository.save(approval);

    // Update tool call status
    await this.toolCallRepository.update(approval.toolCallId, {
      status: ToolCallStatus.FAILED,
      errorJson: { message: `Rejected by approver: ${reason}` },
      endedAt: new Date(),
    });

    // Audit
    await this.auditService.log({
      tenantId,
      actorUserId: userId,
      action: AuditAction.APPROVAL_REJECT,
      entityType: 'ApprovalRequest',
      entityId: id,
      metaJson: { reason, toolCallId: approval.toolCallId },
      correlationId,
    });

    return this.findOne(id, tenantId);
  }

  private async executeApprovedToolCall(
    toolCall: ToolCall,
    correlationId?: string,
  ): Promise<any> {
    const connection = await this.connectionRepository.findOne({
      where: { id: toolCall.connectionId },
    });

    if (!connection) {
      throw new NotFoundException('Connection not found');
    }

    // Update status to RUNNING
    toolCall.status = ToolCallStatus.RUNNING;
    toolCall.startedAt = new Date();
    await this.toolCallRepository.save(toolCall);

    try {
      const result = await this.adapterService.invokeTool(
        connection,
        toolCall.toolName,
        toolCall.inputJson || {},
      );

      const endedAt = new Date();
      const latencyMs = endedAt.getTime() - toolCall.startedAt.getTime();

      if (result.success) {
        // Apply redaction
        let output = result.output;
        let redactionApplied = false;

        const redactionResult =
          await this.redactionService.applyDefault(output);
        if (redactionResult.fieldsRedacted.length > 0) {
          output = redactionResult.redacted;
          redactionApplied = true;

          await this.redactionService.logRedaction(
            toolCall.id,
            null,
            redactionResult.fieldsRedacted,
            redactionResult.patternsMatched,
          );
        }

        toolCall.status = ToolCallStatus.COMPLETED;
        toolCall.outputJson = output;
        toolCall.endedAt = endedAt;
        toolCall.latencyMs = latencyMs;
        toolCall.redactionApplied = redactionApplied;
        await this.toolCallRepository.save(toolCall);

        // Audit
        await this.auditService.log({
          tenantId: toolCall.tenantId,
          actorUserId: toolCall.requestedByUserId,
          actorApiKeyId: toolCall.apiKeyId,
          action: AuditAction.TOOL_INVOKE,
          entityType: 'ToolCall',
          entityId: toolCall.id,
          metaJson: {
            connectionId: toolCall.connectionId,
            toolName: toolCall.toolName,
            latencyMs,
            redactionApplied,
            approvalExecuted: true,
          },
          correlationId,
        });

        return { success: true, output, toolCallId: toolCall.id };
      } else {
        toolCall.status = ToolCallStatus.FAILED;
        toolCall.errorJson = { message: result.error };
        toolCall.endedAt = endedAt;
        toolCall.latencyMs = latencyMs;
        await this.toolCallRepository.save(toolCall);

        return {
          success: false,
          error: result.error,
          toolCallId: toolCall.id,
        };
      }
    } catch (error) {
      const endedAt = new Date();
      toolCall.status = ToolCallStatus.FAILED;
      toolCall.errorJson = { message: error.message };
      toolCall.endedAt = endedAt;
      toolCall.latencyMs = endedAt.getTime() - toolCall.startedAt.getTime();
      await this.toolCallRepository.save(toolCall);

      return {
        success: false,
        error: error.message,
        toolCallId: toolCall.id,
      };
    }
  }

  // Expire stale approvals
  async expireStaleApprovals(): Promise<number> {
    const result = await this.approvalRepository
      .createQueryBuilder()
      .update()
      .set({ status: ApprovalStatus.EXPIRED })
      .where('status = :status', { status: ApprovalStatus.PENDING })
      .andWhere('expiresAt < :now', { now: new Date() })
      .execute();

    return result.affected || 0;
  }
}
