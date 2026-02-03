import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'crypto';
import { ApiKey } from '../../entities/api-key.entity';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    @InjectRepository(ApiKey)
    private apiKeyRepository: Repository<ApiKey>,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const apiKeyHeader = request.headers['x-api-key'];

    // If no API key header, let JWT guard handle it
    if (!apiKeyHeader) {
      return true;
    }

    const keyHash = createHash('sha256').update(apiKeyHeader).digest('hex');

    const apiKey = await this.apiKeyRepository.findOne({
      where: { keyHash, isActive: true },
      relations: ['project', 'project.tenant'],
    });

    if (!apiKey) {
      throw new UnauthorizedException('Invalid API key');
    }

    // Update last used timestamp
    await this.apiKeyRepository.update(apiKey.id, { lastUsedAt: new Date() });

    // Attach API key info to request
    request.apiKey = apiKey;
    request.tenantId = apiKey.project.tenantId;
    request.projectId = apiKey.projectId;
    request.user = {
      id: apiKey.id,
      type: 'APIKEY',
      tenantId: apiKey.project.tenantId,
      projectId: apiKey.projectId,
    };

    return true;
  }
}
