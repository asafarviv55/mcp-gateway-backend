import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { Project } from '../../entities/project.entity';
import { ApiKey } from '../../entities/api-key.entity';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../../common/types/enums';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private projectRepository: Repository<Project>,
    @InjectRepository(ApiKey)
    private apiKeyRepository: Repository<ApiKey>,
    private auditService: AuditService,
  ) {}

  async findAll(tenantId: string): Promise<Project[]> {
    return this.projectRepository.find({
      where: { tenantId },
      order: { name: 'ASC' },
    });
  }

  async findOne(id: string, tenantId: string): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id, tenantId },
      relations: ['apiKeys'],
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async create(
    tenantId: string,
    name: string,
    description?: string,
    userId?: string,
    correlationId?: string,
  ): Promise<Project> {
    const project = this.projectRepository.create({
      tenantId,
      name,
      description,
    });

    const savedProject = await this.projectRepository.save(project);

    await this.auditService.log({
      tenantId,
      actorUserId: userId,
      action: AuditAction.PROJECT_CREATE,
      entityType: 'Project',
      entityId: savedProject.id,
      metaJson: { name },
      correlationId,
    });

    return savedProject;
  }

  async update(
    id: string,
    tenantId: string,
    data: { name?: string; description?: string },
    userId?: string,
    correlationId?: string,
  ): Promise<Project> {
    const project = await this.findOne(id, tenantId);

    Object.assign(project, data);
    await this.projectRepository.save(project);

    await this.auditService.log({
      tenantId,
      actorUserId: userId,
      action: AuditAction.PROJECT_UPDATE,
      entityType: 'Project',
      entityId: id,
      metaJson: data,
      correlationId,
    });

    return project;
  }

  async delete(
    id: string,
    tenantId: string,
    userId?: string,
    correlationId?: string,
  ): Promise<void> {
    const project = await this.findOne(id, tenantId);

    await this.auditService.log({
      tenantId,
      actorUserId: userId,
      action: AuditAction.PROJECT_DELETE,
      entityType: 'Project',
      entityId: id,
      metaJson: { name: project.name },
      correlationId,
    });

    await this.projectRepository.remove(project);
  }

  // API Key Management
  async getApiKeys(projectId: string, tenantId: string): Promise<ApiKey[]> {
    await this.findOne(projectId, tenantId); // Verify access

    return this.apiKeyRepository.find({
      where: { projectId },
      order: { createdAt: 'DESC' },
      select: ['id', 'name', 'projectId', 'createdById', 'lastUsedAt', 'isActive', 'createdAt'],
    });
  }

  async createApiKey(
    projectId: string,
    tenantId: string,
    name: string,
    userId: string,
    correlationId?: string,
  ): Promise<{ apiKey: ApiKey; plainKey: string }> {
    await this.findOne(projectId, tenantId); // Verify access

    // Generate secure random key
    const plainKey = `mcp_${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(plainKey).digest('hex');

    const apiKey = this.apiKeyRepository.create({
      projectId,
      name,
      keyHash,
      createdById: userId,
      isActive: true,
    });

    const savedKey = await this.apiKeyRepository.save(apiKey);

    await this.auditService.log({
      tenantId,
      actorUserId: userId,
      action: AuditAction.APIKEY_CREATE,
      entityType: 'ApiKey',
      entityId: savedKey.id,
      metaJson: { name, projectId },
      correlationId,
    });

    return {
      apiKey: savedKey,
      plainKey, // Only returned once!
    };
  }

  async revokeApiKey(
    keyId: string,
    tenantId: string,
    userId: string,
    correlationId?: string,
  ): Promise<void> {
    const apiKey = await this.apiKeyRepository.findOne({
      where: { id: keyId },
      relations: ['project'],
    });

    if (!apiKey || apiKey.project.tenantId !== tenantId) {
      throw new NotFoundException('API key not found');
    }

    apiKey.isActive = false;
    await this.apiKeyRepository.save(apiKey);

    await this.auditService.log({
      tenantId,
      actorUserId: userId,
      action: AuditAction.APIKEY_REVOKE,
      entityType: 'ApiKey',
      entityId: keyId,
      metaJson: { name: apiKey.name, projectId: apiKey.projectId },
      correlationId,
    });
  }
}
