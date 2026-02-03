import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ToolCall } from './tool-call.entity';
import { RedactionProfile } from './redaction-profile.entity';

@Entity('redaction_applied_logs')
export class RedactionAppliedLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tool_call_id', type: 'uuid' })
  toolCallId: string;

  @Column({ name: 'profile_id', type: 'uuid', nullable: true })
  profileId: string;

  @Column({ name: 'fields_redacted_json', type: 'jsonb' })
  fieldsRedactedJson: string[];

  @Column({ name: 'patterns_matched_json', type: 'jsonb', nullable: true })
  patternsMatchedJson: string[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => ToolCall, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tool_call_id' })
  toolCall: ToolCall;

  @ManyToOne(() => RedactionProfile, { nullable: true })
  @JoinColumn({ name: 'profile_id' })
  profile: RedactionProfile;
}
