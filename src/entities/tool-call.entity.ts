import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { Project } from './project.entity';
import { Connection } from './connection.entity';
import { User } from './user.entity';
import { ApiKey } from './api-key.entity';
import { ApprovalRequest } from './approval-request.entity';
import { ToolCallStatus } from '../common/types/enums';

@Entity('tool_calls')
export class ToolCall {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'project_id', type: 'uuid', nullable: true })
  projectId: string;

  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @Column({ name: 'tool_name', length: 255 })
  toolName: string;

  @Column({ name: 'input_json', type: 'jsonb', nullable: true })
  inputJson: Record<string, any>;

  @Column({ name: 'output_json', type: 'jsonb', nullable: true })
  outputJson: Record<string, any>;

  @Column({
    type: 'enum',
    enum: ToolCallStatus,
    default: ToolCallStatus.PENDING,
  })
  status: ToolCallStatus;

  @Column({ name: 'error_json', type: 'jsonb', nullable: true })
  errorJson: Record<string, any>;

  @Column({ name: 'requested_by_user_id', type: 'uuid', nullable: true })
  requestedByUserId: string;

  @Column({ name: 'api_key_id', type: 'uuid', nullable: true })
  apiKeyId: string;

  @Column({ name: 'policy_decision', length: 50, nullable: true })
  policyDecision: string;

  @Column({ name: 'policy_reason', type: 'text', nullable: true })
  policyReason: string;

  @Column({ name: 'started_at', type: 'timestamp', nullable: true })
  startedAt: Date;

  @Column({ name: 'ended_at', type: 'timestamp', nullable: true })
  endedAt: Date;

  @Column({ name: 'latency_ms', type: 'int', nullable: true })
  latencyMs: number;

  @Column({ name: 'redaction_applied', default: false })
  redactionApplied: boolean;

  @Column({ name: 'correlation_id', length: 100, nullable: true })
  correlationId: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @ManyToOne(() => Project, (project) => project.toolCalls, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ManyToOne(() => Connection, (connection) => connection.toolCalls, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'connection_id' })
  connection: Connection;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'requested_by_user_id' })
  requestedByUser: User;

  @ManyToOne(() => ApiKey, (apiKey) => apiKey.toolCalls, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'api_key_id' })
  apiKey: ApiKey;

  @OneToOne(() => ApprovalRequest, (request) => request.toolCall)
  approvalRequest: ApprovalRequest;
}
