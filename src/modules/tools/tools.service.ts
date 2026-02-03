import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ToolCatalog } from '../../entities/tool-catalog.entity';
import { ResourceCatalog } from '../../entities/resource-catalog.entity';
import { ToolCall } from '../../entities/tool-call.entity';
import { Connection } from '../../entities/connection.entity';

@Injectable()
export class ToolsService {
  constructor(
    @InjectRepository(ToolCatalog)
    private toolRepository: Repository<ToolCatalog>,
    @InjectRepository(ResourceCatalog)
    private resourceRepository: Repository<ResourceCatalog>,
    @InjectRepository(ToolCall)
    private toolCallRepository: Repository<ToolCall>,
    @InjectRepository(Connection)
    private connectionRepository: Repository<Connection>,
  ) {}

  async findAllTools(
    tenantId: string,
    filters?: {
      connectionId?: string;
      search?: string;
      isSensitive?: boolean;
    },
  ): Promise<ToolCatalog[]> {
    const query = this.toolRepository
      .createQueryBuilder('tool')
      .innerJoin('tool.connection', 'connection')
      .where('connection.tenantId = :tenantId', { tenantId })
      .andWhere('connection.isActive = :isActive', { isActive: true });

    if (filters?.connectionId) {
      query.andWhere('tool.connectionId = :connectionId', {
        connectionId: filters.connectionId,
      });
    }

    if (filters?.search) {
      query.andWhere(
        '(tool.toolName ILIKE :search OR tool.description ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    if (filters?.isSensitive !== undefined) {
      query.andWhere('tool.isSensitive = :isSensitive', {
        isSensitive: filters.isSensitive,
      });
    }

    query.orderBy('tool.toolName', 'ASC');

    return query.getMany();
  }

  async findAllResources(
    tenantId: string,
    filters?: {
      connectionId?: string;
      uriPrefix?: string;
    },
  ): Promise<ResourceCatalog[]> {
    const query = this.resourceRepository
      .createQueryBuilder('resource')
      .innerJoin('resource.connection', 'connection')
      .where('connection.tenantId = :tenantId', { tenantId })
      .andWhere('connection.isActive = :isActive', { isActive: true });

    if (filters?.connectionId) {
      query.andWhere('resource.connectionId = :connectionId', {
        connectionId: filters.connectionId,
      });
    }

    if (filters?.uriPrefix) {
      query.andWhere('resource.resourceUri LIKE :uriPrefix', {
        uriPrefix: `${filters.uriPrefix}%`,
      });
    }

    query.orderBy('resource.resourceUri', 'ASC');

    return query.getMany();
  }

  async getToolCallHistory(
    tenantId: string,
    filters?: {
      connectionId?: string;
      toolName?: string;
      status?: string;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ data: ToolCall[]; total: number }> {
    const query = this.toolCallRepository
      .createQueryBuilder('toolCall')
      .where('toolCall.tenantId = :tenantId', { tenantId });

    if (filters?.connectionId) {
      query.andWhere('toolCall.connectionId = :connectionId', {
        connectionId: filters.connectionId,
      });
    }

    if (filters?.toolName) {
      query.andWhere('toolCall.toolName = :toolName', {
        toolName: filters.toolName,
      });
    }

    if (filters?.status) {
      query.andWhere('toolCall.status = :status', { status: filters.status });
    }

    const total = await query.getCount();

    query
      .orderBy('toolCall.createdAt', 'DESC')
      .skip(filters?.offset || 0)
      .take(filters?.limit || 50);

    const data = await query.getMany();

    return { data, total };
  }
}
