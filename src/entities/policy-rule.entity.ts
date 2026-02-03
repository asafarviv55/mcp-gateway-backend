import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Policy } from './policy.entity';
import { PolicyEffect } from '../common/types/enums';

@Entity('policy_rules')
export class PolicyRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'policy_id', type: 'uuid' })
  policyId: string;

  @Column({ name: 'match_connection_id', type: 'uuid', nullable: true })
  matchConnectionId: string;

  @Column({ name: 'match_tool_pattern', length: 255, nullable: true })
  matchToolPattern: string;

  @Column({ name: 'match_resource_prefix', length: 500, nullable: true })
  matchResourcePrefix: string;

  @Column({ name: 'match_action_type', length: 100, nullable: true })
  matchActionType: string;

  @Column({
    type: 'enum',
    enum: PolicyEffect,
    default: PolicyEffect.DENY,
  })
  effect: PolicyEffect;

  @Column({ name: 'allowed_roles', type: 'jsonb', default: [] })
  allowedRoles: string[];

  @Column({ name: 'env_restrictions', type: 'jsonb', default: [] })
  envRestrictions: string[];

  @Column({ name: 'rate_limit_per_min', type: 'int', nullable: true })
  rateLimitPerMin: number;

  @Column({ name: 'required_approvals', type: 'int', nullable: true })
  requiredApprovals: number;

  @Column({ name: 'required_approver_roles', type: 'jsonb', default: [] })
  requiredApproverRoles: string[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Policy, (policy) => policy.rules, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;
}
