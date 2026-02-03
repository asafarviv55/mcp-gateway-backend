import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { AuditLog } from '../../entities/audit-log.entity';
import { AuditAction } from '../../common/types/enums';

export interface CreateAuditLogDto {
  tenantId: string;
  actorUserId?: string;
  actorApiKeyId?: string;
  action: AuditAction;
  entityType?: string;
  entityId?: string;
  metaJson?: Record<string, any>;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuditQueryFilters {
  dateFrom?: Date;
  dateTo?: Date;
  action?: AuditAction;
  actorId?: string;
  entityType?: string;
  entityId?: string;
  connectionId?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private auditRepository: Repository<AuditLog>,
  ) {}

  async log(dto: CreateAuditLogDto): Promise<AuditLog> {
    const log = this.auditRepository.create(dto);
    return this.auditRepository.save(log);
  }

  async findAll(
    tenantId: string,
    filters?: AuditQueryFilters,
  ): Promise<{ data: AuditLog[]; total: number }> {
    const query = this.auditRepository
      .createQueryBuilder('audit')
      .where('audit.tenantId = :tenantId', { tenantId });

    if (filters?.dateFrom && filters?.dateTo) {
      query.andWhere('audit.createdAt BETWEEN :dateFrom AND :dateTo', {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      });
    } else if (filters?.dateFrom) {
      query.andWhere('audit.createdAt >= :dateFrom', {
        dateFrom: filters.dateFrom,
      });
    } else if (filters?.dateTo) {
      query.andWhere('audit.createdAt <= :dateTo', {
        dateTo: filters.dateTo,
      });
    }

    if (filters?.action) {
      query.andWhere('audit.action = :action', { action: filters.action });
    }

    if (filters?.actorId) {
      query.andWhere(
        '(audit.actorUserId = :actorId OR audit.actorApiKeyId = :actorId)',
        { actorId: filters.actorId },
      );
    }

    if (filters?.entityType) {
      query.andWhere('audit.entityType = :entityType', {
        entityType: filters.entityType,
      });
    }

    if (filters?.entityId) {
      query.andWhere('audit.entityId = :entityId', {
        entityId: filters.entityId,
      });
    }

    if (filters?.connectionId) {
      query.andWhere("audit.metaJson->>'connectionId' = :connectionId", {
        connectionId: filters.connectionId,
      });
    }

    const total = await query.getCount();

    query
      .orderBy('audit.createdAt', 'DESC')
      .skip(filters?.offset || 0)
      .take(filters?.limit || 50);

    const data = await query.getMany();

    return { data, total };
  }

  async findOne(id: string, tenantId: string): Promise<AuditLog | null> {
    return this.auditRepository.findOne({
      where: { id, tenantId },
    });
  }

  async getActionCounts(
    tenantId: string,
    dateFrom: Date,
    dateTo: Date,
  ): Promise<{ action: string; count: number }[]> {
    const result = await this.auditRepository
      .createQueryBuilder('audit')
      .select('audit.action', 'action')
      .addSelect('COUNT(*)', 'count')
      .where('audit.tenantId = :tenantId', { tenantId })
      .andWhere('audit.createdAt BETWEEN :dateFrom AND :dateTo', {
        dateFrom,
        dateTo,
      })
      .groupBy('audit.action')
      .getRawMany();

    return result.map((r) => ({
      action: r.action,
      count: parseInt(r.count, 10),
    }));
  }
}
