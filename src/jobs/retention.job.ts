import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { ToolCall } from '../entities/tool-call.entity';

@Injectable()
export class RetentionJob {
  private readonly logger = new Logger(RetentionJob.name);
  private readonly retentionDays: number;

  constructor(
    @InjectRepository(ToolCall)
    private toolCallRepository: Repository<ToolCall>,
    private configService: ConfigService,
  ) {
    this.retentionDays = this.configService.get<number>(
      'retention.toolCallDays',
      30,
    );
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleRetentionCleanup() {
    this.logger.log('Starting tool call retention cleanup...');

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);

    try {
      // Clear input/output JSON for old tool calls but keep metadata
      const result = await this.toolCallRepository
        .createQueryBuilder()
        .update()
        .set({
          inputJson: null,
          outputJson: null,
        })
        .where('createdAt < :cutoffDate', { cutoffDate })
        .andWhere('inputJson IS NOT NULL OR outputJson IS NOT NULL')
        .execute();

      this.logger.log(
        `Retention cleanup complete: ${result.affected} tool calls cleaned (older than ${this.retentionDays} days)`,
      );
    } catch (error) {
      this.logger.error(`Retention cleanup failed: ${error.message}`);
    }
  }
}
