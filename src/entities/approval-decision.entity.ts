import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ApprovalRequest } from './approval-request.entity';
import { User } from './user.entity';
import { ApprovalDecisionType } from '../common/types/enums';

@Entity('approval_decisions')
export class ApprovalDecision {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'request_id', type: 'uuid' })
  requestId: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({
    type: 'enum',
    enum: ApprovalDecisionType,
  })
  decision: ApprovalDecisionType;

  @Column({ type: 'text', nullable: true })
  reason: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => ApprovalRequest, (request) => request.decisions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'request_id' })
  request: ApprovalRequest;

  @ManyToOne(() => User, (user) => user.approvalDecisions)
  @JoinColumn({ name: 'user_id' })
  user: User;
}
