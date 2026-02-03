import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { MembershipRole, hasRole } from '../types/enums';
import { Membership } from '../../entities/membership.entity';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectRepository(Membership)
    private membershipRepository: Repository<Membership>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<MembershipRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = request.tenantId || request.headers['x-tenant-id'];

    if (!user || !tenantId) {
      throw new ForbiddenException('User or tenant context not found');
    }

    // For API keys, check if project-based access is sufficient
    if (user.type === 'APIKEY') {
      // API keys inherit project owner's permissions or have operator-level access
      return requiredRoles.some((role) =>
        hasRole(MembershipRole.OPERATOR, role),
      );
    }

    // For users, check membership role
    const membership = await this.membershipRepository.findOne({
      where: { userId: user.id, tenantId },
    });

    if (!membership) {
      throw new ForbiddenException('No membership found for this tenant');
    }

    const hasRequiredRole = requiredRoles.some((role) =>
      hasRole(membership.role, role),
    );

    if (!hasRequiredRole) {
      throw new ForbiddenException(
        `Required role: ${requiredRoles.join(' or ')}. Your role: ${membership.role}`,
      );
    }

    // Attach role to request for later use
    request.userRole = membership.role;

    return true;
  }
}
