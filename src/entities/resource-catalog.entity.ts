import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Connection } from './connection.entity';

@Entity('resource_catalog')
@Unique(['connectionId', 'resourceUri'])
export class ResourceCatalog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @Column({ name: 'resource_uri', length: 500 })
  resourceUri: string;

  @Column({ length: 255, nullable: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'meta_json', type: 'jsonb', nullable: true })
  metaJson: Record<string, any>;

  @Column({ name: 'last_discovered_at', type: 'timestamp' })
  lastDiscoveredAt: Date;

  @ManyToOne(() => Connection, (connection) => connection.resources, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'connection_id' })
  connection: Connection;
}
