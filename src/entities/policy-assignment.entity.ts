import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { Policy } from './policy.entity';
import { Project } from './project.entity';
import { PolicyScope } from '../common/types/enums';

@Entity('policy_assignments')
export class PolicyAssignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'policy_id', type: 'uuid' })
  policyId: string;

  @Column({
    type: 'enum',
    enum: PolicyScope,
    default: PolicyScope.TENANT,
  })
  scope: PolicyScope;

  @Column({ name: 'project_id', type: 'uuid', nullable: true })
  projectId: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @ManyToOne(() => Policy, (policy) => policy.assignments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;

  @ManyToOne(() => Project, (project) => project.policyAssignments, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'project_id' })
  project: Project;
}
