import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { ToolCall } from '../../entities/tool-call.entity';
import { Connection } from '../../entities/connection.entity';
import { ApprovalRequest } from '../../entities/approval-request.entity';
import { Membership } from '../../entities/membership.entity';
import { AdapterService } from '../../adapters/adapter.service';
import { PolicyEngineService } from '../policies/policy-engine.service';
import { RedactionService } from '../redaction/redaction.service';
import { AuditService } from '../audit/audit.service';
import {
  ToolCallStatus,
  ApprovalStatus,
  AuditAction,
  MembershipRole,
} from '../../common/types/enums';
import { PolicyContext } from '../../common/types';
import { InvokeDto } from './dto';

export interface InvokeResult {
  status: 'OK' | 'WAITING_APPROVAL' | 'DENIED';
  toolCallId?: string;
  output?: any;
  error?: string;
  reason?: string;
  approvalRequestId?: string;
  redactionApplied?: boolean;
}

@Injectable()
export class InvokeService {
  constructor(
    @InjectRepository(ToolCall)
    private toolCallRepository: Repository<ToolCall>,
    @InjectRepository(Connection)
    private connectionRepository: Repository<Connection>,
    @InjectRepository(ApprovalRequest)
    private approvalRepository: Repository<ApprovalRequest>,
    @InjectRepository(Membership)
    private membershipRepository: Repository<Membership>,
    private adapterService: AdapterService,
    private policyEngine: PolicyEngineService,
    private redactionService: RedactionService,
    private auditService: AuditService,
    private configService: ConfigService,
  ) {}

  async invoke(
    tenantId: string,
    dto: InvokeDto,
    actor: {
      type: 'USER' | 'APIKEY';
      id: string;
      userId?: string;
      apiKeyId?: string;
    },
    correlationId?: string,
  ): Promise<InvokeResult> {
    // 1. Load and validate connection
    const connection = await this.connectionRepository.findOne({
      where: { id: dto.connectionId, tenantId, isActive: true },
    });

    if (!connection) {
      throw new NotFoundException('Connection not found or inactive');
    }

    // 2. Get actor's role
    let actorRole: MembershipRole | undefined;
    if (actor.type === 'USER') {
      const membership = await this.membershipRepository.findOne({
        where: { userId: actor.id, tenantId },
      });
      actorRole = membership?.role;
    } else {
      // API keys get operator-level access
      actorRole = MembershipRole.OPERATOR;
    }

    // 3. Evaluate policy
    const policyContext: PolicyContext = {
      actor: {
        type: actor.type,
        id: actor.id,
        role: actorRole,
        tenantId,
      },
      tenantId,
      projectId: dto.projectId,
      connectionId: dto.connectionId,
      toolName: dto.toolName,
      resourceUri: dto.resourceUri,
      actionType: dto.actionType || 'invoke',
    };

    const evaluation = await this.policyEngine.evaluate(policyContext);

    // 4. Handle DENY
    if (evaluation.decision === 'DENY') {
      await this.auditService.log({
        tenantId,
        actorUserId: actor.userId,
        actorApiKeyId: actor.apiKeyId,
        action: AuditAction.TOOL_INVOKE_DENIED,
        entityType: 'ToolCall',
        metaJson: {
          connectionId: dto.connectionId,
          toolName: dto.toolName,
          reason: evaluation.reason,
        },
        correlationId,
      });

      throw new ForbiddenException({
        error: 'DENIED',
        reason: evaluation.reason,
        matchedRules: evaluation.matchedRules,
      });
    }

    // 5. Create ToolCall record
    const toolCall = this.toolCallRepository.create({
      tenantId,
      projectId: dto.projectId,
      connectionId: dto.connectionId,
      toolName: dto.toolName,
      inputJson: dto.inputJson,
      status:
        evaluation.decision === 'REQUIRE_APPROVAL'
          ? ToolCallStatus.WAITING_APPROVAL
          : ToolCallStatus.PENDING,
      requestedByUserId: actor.userId,
      apiKeyId: actor.apiKeyId,
      policyDecision: evaluation.decision,
      policyReason: evaluation.reason,
      correlationId,
    });

    const savedToolCall = await this.toolCallRepository.save(toolCall);

    // 6. Handle REQUIRE_APPROVAL
    if (evaluation.decision === 'REQUIRE_APPROVAL') {
      const expiryHours = this.configService.get<number>('approval.expiryHours', 24);
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + expiryHours);

      const approvalRequest = this.approvalRepository.create({
        tenantId,
        toolCallId: savedToolCall.id,
        status: ApprovalStatus.PENDING,
        requiredApprovals: evaluation.requiredApprovals || 1,
        requiredRoles: evaluation.requiredApproverRoles || [],
        reason: `Tool "${dto.toolName}" requires approval`,
        expiresAt,
      });

      const savedApproval = await this.approvalRepository.save(approvalRequest);

      await this.auditService.log({
        tenantId,
        actorUserId: actor.userId,
        actorApiKeyId: actor.apiKeyId,
        action: AuditAction.TOOL_INVOKE_PENDING_APPROVAL,
        entityType: 'ToolCall',
        entityId: savedToolCall.id,
        metaJson: {
          connectionId: dto.connectionId,
          toolName: dto.toolName,
          approvalRequestId: savedApproval.id,
          requiredApprovals: evaluation.requiredApprovals,
        },
        correlationId,
      });

      return {
        status: 'WAITING_APPROVAL',
        toolCallId: savedToolCall.id,
        approvalRequestId: savedApproval.id,
        reason: evaluation.reason,
      };
    }

    // 7. Execute tool (ALLOW)
    return this.executeToolCall(savedToolCall, connection, actor, correlationId);
  }

  async executeToolCall(
    toolCall: ToolCall,
    connection?: Connection,
    actor?: { userId?: string; apiKeyId?: string },
    correlationId?: string,
  ): Promise<InvokeResult> {
    // Load connection if not provided
    if (!connection) {
      connection = await this.connectionRepository.findOne({
        where: { id: toolCall.connectionId },
      });

      if (!connection) {
        throw new NotFoundException('Connection not found');
      }
    }

    // Update status to RUNNING
    toolCall.status = ToolCallStatus.RUNNING;
    toolCall.startedAt = new Date();
    await this.toolCallRepository.save(toolCall);

    try {
      // Invoke tool via adapter
      const result = await this.adapterService.invokeTool(
        connection,
        toolCall.toolName,
        toolCall.inputJson || {},
      );

      const endedAt = new Date();
      const latencyMs = endedAt.getTime() - toolCall.startedAt.getTime();

      if (result.success) {
        // Apply redaction if needed
        let output = result.output;
        let redactionApplied = false;

        const redactionResult = await this.redactionService.applyDefault(output);
        if (redactionResult.fieldsRedacted.length > 0) {
          output = redactionResult.redacted;
          redactionApplied = true;

          // Log redaction
          await this.redactionService.logRedaction(
            toolCall.id,
            null,
            redactionResult.fieldsRedacted,
            redactionResult.patternsMatched,
          );
        }

        // Update tool call with result
        toolCall.status = ToolCallStatus.COMPLETED;
        toolCall.outputJson = output;
        toolCall.endedAt = endedAt;
        toolCall.latencyMs = latencyMs;
        toolCall.redactionApplied = redactionApplied;
        await this.toolCallRepository.save(toolCall);

        // Audit log
        await this.auditService.log({
          tenantId: toolCall.tenantId,
          actorUserId: actor?.userId || toolCall.requestedByUserId,
          actorApiKeyId: actor?.apiKeyId || toolCall.apiKeyId,
          action: AuditAction.TOOL_INVOKE,
          entityType: 'ToolCall',
          entityId: toolCall.id,
          metaJson: {
            connectionId: toolCall.connectionId,
            toolName: toolCall.toolName,
            latencyMs,
            redactionApplied,
          },
          correlationId,
        });

        return {
          status: 'OK',
          toolCallId: toolCall.id,
          output,
          redactionApplied,
        };
      } else {
        // Tool returned error
        toolCall.status = ToolCallStatus.FAILED;
        toolCall.errorJson = { message: result.error };
        toolCall.endedAt = endedAt;
        toolCall.latencyMs = latencyMs;
        await this.toolCallRepository.save(toolCall);

        return {
          status: 'OK', // Request succeeded, tool returned error
          toolCallId: toolCall.id,
          error: result.error,
        };
      }
    } catch (error) {
      // Exception during execution
      const endedAt = new Date();
      const latencyMs = endedAt.getTime() - toolCall.startedAt.getTime();

      toolCall.status = ToolCallStatus.FAILED;
      toolCall.errorJson = {
        message: error.message,
        stack: error.stack,
      };
      toolCall.endedAt = endedAt;
      toolCall.latencyMs = latencyMs;
      await this.toolCallRepository.save(toolCall);

      throw new BadRequestException({
        error: 'EXECUTION_FAILED',
        message: error.message,
        toolCallId: toolCall.id,
      });
    }
  }

  async getToolCall(id: string, tenantId: string): Promise<ToolCall> {
    const toolCall = await this.toolCallRepository.findOne({
      where: { id, tenantId },
      relations: ['connection', 'approvalRequest'],
    });

    if (!toolCall) {
      throw new NotFoundException('Tool call not found');
    }

    return toolCall;
  }
}
