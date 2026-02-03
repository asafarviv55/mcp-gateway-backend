import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'crypto';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ApiKey } from '../../entities/api-key.entity';

@Injectable()
export class CombinedAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    @InjectRepository(ApiKey)
    private apiKeyRepository: Repository<ApiKey>,
  ) {
    super();
  }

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

    // Try API key authentication first
    if (apiKeyHeader) {
      const keyHash = createHash('sha256').update(apiKeyHeader).digest('hex');

      const apiKey = await this.apiKeyRepository.findOne({
        where: { keyHash, isActive: true },
        relations: ['project', 'project.tenant'],
      });

      if (apiKey) {
        await this.apiKeyRepository.update(apiKey.id, {
          lastUsedAt: new Date(),
        });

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

      throw new UnauthorizedException('Invalid API key');
    }

    // Fall back to JWT authentication
    return super.canActivate(context) as Promise<boolean>;
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();

    // If already authenticated via API key, skip JWT validation
    if (request.apiKey) {
      return request.user;
    }

    if (err || !user) {
      throw err || new UnauthorizedException('Authentication required');
    }

    return user;
  }
}
