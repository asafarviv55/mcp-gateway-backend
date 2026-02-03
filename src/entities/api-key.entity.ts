import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { Project } from './project.entity';
import { User } from './user.entity';
import { ToolCall } from './tool-call.entity';
import { AuditLog } from './audit-log.entity';

@Entity('api_keys')
export class ApiKey {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'key_hash', length: 64 })
  keyHash: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'created_by_id', type: 'uuid' })
  createdById: string;

  @Column({ name: 'last_used_at', type: 'timestamp', nullable: true })
  lastUsedAt: Date;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Project, (project) => project.apiKeys, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ManyToOne(() => User, (user) => user.createdApiKeys)
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;

  @OneToMany(() => ToolCall, (toolCall) => toolCall.apiKey)
  toolCalls: ToolCall[];

  @OneToMany(() => AuditLog, (log) => log.actorApiKey)
  auditLogs: AuditLog[];
}
