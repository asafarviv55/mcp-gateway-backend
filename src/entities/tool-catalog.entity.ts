import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Connection } from './connection.entity';

@Entity('tool_catalog')
@Unique(['connectionId', 'toolName'])
export class ToolCatalog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @Column({ name: 'tool_name', length: 255 })
  toolName: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'tool_schema_json', type: 'jsonb', nullable: true })
  toolSchemaJson: Record<string, any>;

  @Column({ name: 'is_sensitive', default: false })
  isSensitive: boolean;

  @Column({ name: 'last_discovered_at', type: 'timestamp' })
  lastDiscoveredAt: Date;

  @ManyToOne(() => Connection, (connection) => connection.tools, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'connection_id' })
  connection: Connection;
}
