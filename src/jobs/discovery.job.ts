import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Connection } from '../entities/connection.entity';
import { AdapterService } from '../adapters/adapter.service';
import { ToolCatalog } from '../entities/tool-catalog.entity';
import { ResourceCatalog } from '../entities/resource-catalog.entity';

@Injectable()
export class DiscoveryJob {
  private readonly logger = new Logger(DiscoveryJob.name);
  private isRunning = false;

  constructor(
    @InjectRepository(Connection)
    private connectionRepository: Repository<Connection>,
    @InjectRepository(ToolCatalog)
    private toolRepository: Repository<ToolCatalog>,
    @InjectRepository(ResourceCatalog)
    private resourceRepository: Repository<ResourceCatalog>,
    private adapterService: AdapterService,
  ) {}

  // Disabled by default - uncomment to enable scheduled discovery
  // @Cron(CronExpression.EVERY_HOUR)
  async handleDiscoveryRefresh() {
    if (this.isRunning) {
      this.logger.warn('Discovery job already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Starting scheduled discovery refresh...');

    try {
      const connections = await this.connectionRepository.find({
        where: { isActive: true },
      });

      let successCount = 0;
      let errorCount = 0;

      for (const connection of connections) {
        try {
          const result = await this.adapterService.discover(connection);
          const now = new Date();

          // Update tool catalog
          for (const tool of result.tools) {
            await this.toolRepository.upsert(
              {
                connectionId: connection.id,
                toolName: tool.name,
                description: tool.description,
                toolSchemaJson: tool.schema,
                isSensitive: tool.isSensitive ?? false,
                lastDiscoveredAt: now,
              },
              { conflictPaths: ['connectionId', 'toolName'] },
            );
          }

          // Update resource catalog
          for (const resource of result.resources) {
            await this.resourceRepository.upsert(
              {
                connectionId: connection.id,
                resourceUri: resource.uri,
                name: resource.name,
                description: resource.description,
                metaJson: resource.meta,
                lastDiscoveredAt: now,
              },
              { conflictPaths: ['connectionId', 'resourceUri'] },
            );
          }

          successCount++;
          this.logger.debug(
            `Refreshed ${connection.name}: ${result.tools.length} tools, ${result.resources.length} resources`,
          );
        } catch (error) {
          errorCount++;
          this.logger.error(
            `Failed to refresh ${connection.name}: ${error.message}`,
          );
        }
      }

      this.logger.log(
        `Discovery refresh complete: ${successCount} succeeded, ${errorCount} failed`,
      );
    } finally {
      this.isRunning = false;
    }
  }
}
