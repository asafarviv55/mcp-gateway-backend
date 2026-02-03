import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { ConnectionSecret } from './connection-secret.entity';
import { ToolCatalog } from './tool-catalog.entity';
import { ResourceCatalog } from './resource-catalog.entity';
import { ToolCall } from './tool-call.entity';
import { ConnectionType } from '../common/types/enums';

@Entity('connections')
export class Connection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ length: 255 })
  name: string;

  @Column({
    type: 'enum',
    enum: ConnectionType,
    default: ConnectionType.DEMO_LOCAL,
  })
  type: ConnectionType;

  @Column({ name: 'base_url', length: 500, nullable: true })
  baseUrl: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'jsonb', nullable: true })
  config: Record<string, any>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Tenant, (tenant) => tenant.connections, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @OneToMany(() => ConnectionSecret, (secret) => secret.connection)
  secrets: ConnectionSecret[];

  @OneToMany(() => ToolCatalog, (tool) => tool.connection)
  tools: ToolCatalog[];

  @OneToMany(() => ResourceCatalog, (resource) => resource.connection)
  resources: ResourceCatalog[];

  @OneToMany(() => ToolCall, (toolCall) => toolCall.connection)
  toolCalls: ToolCall[];
}
