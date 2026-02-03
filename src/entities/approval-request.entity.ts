import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { ToolCall } from './tool-call.entity';
import { ApprovalDecision } from './approval-decision.entity';
import { ApprovalStatus } from '../common/types/enums';

@Entity('approval_requests')
export class ApprovalRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'tool_call_id', type: 'uuid' })
  toolCallId: string;

  @Column({
    type: 'enum',
    enum: ApprovalStatus,
    default: ApprovalStatus.PENDING,
  })
  status: ApprovalStatus;

  @Column({ name: 'required_approvals', type: 'int', default: 1 })
  requiredApprovals: number;

  @Column({ name: 'required_roles', type: 'jsonb', default: [] })
  requiredRoles: string[];

  @Column({ type: 'text', nullable: true })
  reason: string;

  @Column({ name: 'expires_at', type: 'timestamp', nullable: true })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @OneToOne(() => ToolCall, (toolCall) => toolCall.approvalRequest, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tool_call_id' })
  toolCall: ToolCall;

  @OneToMany(() => ApprovalDecision, (decision) => decision.request)
  decisions: ApprovalDecision[];
}
