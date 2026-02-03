import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { Connection } from '../../entities/connection.entity';
import { ConnectionSecret } from '../../entities/connection-secret.entity';
import { ToolCatalog } from '../../entities/tool-catalog.entity';
import { ResourceCatalog } from '../../entities/resource-catalog.entity';
import { AdapterService } from '../../adapters/adapter.service';
import { CreateConnectionDto, UpdateConnectionDto } from './dto';

@Injectable()
export class ConnectionsService {
  private readonly encryptionKey: Buffer;

  constructor(
    @InjectRepository(Connection)
    private connectionRepository: Repository<Connection>,
    @InjectRepository(ConnectionSecret)
    private secretRepository: Repository<ConnectionSecret>,
    @InjectRepository(ToolCatalog)
    private toolRepository: Repository<ToolCatalog>,
    @InjectRepository(ResourceCatalog)
    private resourceRepository: Repository<ResourceCatalog>,
    private adapterService: AdapterService,
    private configService: ConfigService,
  ) {
    const keyHex = this.configService.get<string>('encryption.key');
    this.encryptionKey = Buffer.from(keyHex, 'hex');
  }

  async findAll(tenantId: string): Promise<Connection[]> {
    return this.connectionRepository.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, tenantId: string): Promise<Connection> {
    const connection = await this.connectionRepository.findOne({
      where: { id, tenantId },
      relations: ['tools', 'resources'],
    });

    if (!connection) {
      throw new NotFoundException('Connection not found');
    }

    return connection;
  }

  async create(
    tenantId: string,
    dto: CreateConnectionDto,
    userId: string,
  ): Promise<Connection> {
    const connection = this.connectionRepository.create({
      tenantId,
      name: dto.name,
      type: dto.type,
      baseUrl: dto.baseUrl,
      isActive: dto.isActive ?? true,
      config: dto.config,
    });

    const savedConnection = await this.connectionRepository.save(connection);

    // Store encrypted secret if provided
    if (dto.secret) {
      await this.storeSecret(savedConnection.id, dto.secret, userId);
    }

    return this.findOne(savedConnection.id, tenantId);
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateConnectionDto,
    userId: string,
  ): Promise<Connection> {
    const connection = await this.findOne(id, tenantId);

    Object.assign(connection, {
      name: dto.name ?? connection.name,
      baseUrl: dto.baseUrl ?? connection.baseUrl,
      isActive: dto.isActive ?? connection.isActive,
      config: dto.config ?? connection.config,
    });

    await this.connectionRepository.save(connection);

    // Update secret if provided
    if (dto.secret) {
      await this.storeSecret(id, dto.secret, userId);
    }

    return this.findOne(id, tenantId);
  }

  async delete(id: string, tenantId: string): Promise<void> {
    const connection = await this.findOne(id, tenantId);
    await this.connectionRepository.remove(connection);
  }

  // Discovery
  async discover(
    id: string,
    tenantId: string,
  ): Promise<{ tools: number; resources: number }> {
    const connection = await this.findOne(id, tenantId);

    const result = await this.adapterService.discover(connection);
    const now = new Date();

    // Update tool catalog
    for (const tool of result.tools) {
      await this.toolRepository.upsert(
        {
          connectionId: id,
          toolName: tool.name,
          description: tool.description,
          toolSchemaJson: tool.schema,
          isSensitive: tool.isSensitive ?? false,
          lastDiscoveredAt: now,
        },
        {
          conflictPaths: ['connectionId', 'toolName'],
        },
      );
    }

    // Remove tools no longer present
    const currentToolNames = result.tools.map((t) => t.name);
    if (currentToolNames.length > 0) {
      await this.toolRepository
        .createQueryBuilder()
        .delete()
        .where('connectionId = :id', { id })
        .andWhere('toolName NOT IN (:...names)', { names: currentToolNames })
        .execute();
    }

    // Update resource catalog
    for (const resource of result.resources) {
      await this.resourceRepository.upsert(
        {
          connectionId: id,
          resourceUri: resource.uri,
          name: resource.name,
          description: resource.description,
          metaJson: resource.meta,
          lastDiscoveredAt: now,
        },
        {
          conflictPaths: ['connectionId', 'resourceUri'],
        },
      );
    }

    // Remove resources no longer present
    const currentResourceUris = result.resources.map((r) => r.uri);
    if (currentResourceUris.length > 0) {
      await this.resourceRepository
        .createQueryBuilder()
        .delete()
        .where('connectionId = :id', { id })
        .andWhere('resourceUri NOT IN (:...uris)', { uris: currentResourceUris })
        .execute();
    }

    return {
      tools: result.tools.length,
      resources: result.resources.length,
    };
  }

  async getTools(id: string, tenantId: string): Promise<ToolCatalog[]> {
    await this.findOne(id, tenantId); // Verify access
    return this.toolRepository.find({
      where: { connectionId: id },
      order: { toolName: 'ASC' },
    });
  }

  async getResources(id: string, tenantId: string): Promise<ResourceCatalog[]> {
    await this.findOne(id, tenantId); // Verify access
    return this.resourceRepository.find({
      where: { connectionId: id },
      order: { resourceUri: 'ASC' },
    });
  }

  // Secret management with AES-256-GCM encryption
  private async storeSecret(
    connectionId: string,
    secret: string,
    userId: string,
  ): Promise<void> {
    const encryptedPayload = this.encrypt(secret);

    // Remove existing secrets
    await this.secretRepository.delete({ connectionId });

    // Store new secret
    const secretEntity = this.secretRepository.create({
      connectionId,
      encryptedPayload,
      createdById: userId,
    });

    await this.secretRepository.save(secretEntity);
  }

  async getDecryptedSecret(connectionId: string): Promise<string | null> {
    const secret = await this.secretRepository.findOne({
      where: { connectionId },
      order: { createdAt: 'DESC' },
    });

    if (!secret) {
      return null;
    }

    return this.decrypt(secret.encryptedPayload);
  }

  private encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    // Format: iv:authTag:ciphertext
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  private decrypt(encrypted: string): string {
    const [ivHex, authTagHex, ciphertext] = encrypted.split(':');

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      iv,
    );
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }
}
