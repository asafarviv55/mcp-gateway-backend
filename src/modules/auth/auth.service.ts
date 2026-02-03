import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../../entities/user.entity';
import { Membership } from '../../entities/membership.entity';
import { JwtPayload } from '../../common/types';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Membership)
    private membershipRepository: Repository<Membership>,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.userRepository.findOne({ where: { email } });

    if (!user) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      return null;
    }

    return user;
  }

  async login(user: User, tenantId?: string) {
    // Get user's memberships
    const memberships = await this.membershipRepository.find({
      where: { userId: user.id },
      relations: ['tenant'],
    });

    if (memberships.length === 0) {
      throw new BadRequestException('User has no tenant memberships');
    }

    // If tenantId provided, verify user has access
    let selectedTenantId = tenantId;
    let selectedMembership = memberships[0];

    if (tenantId) {
      const membership = memberships.find((m) => m.tenantId === tenantId);
      if (!membership) {
        throw new UnauthorizedException('No access to specified tenant');
      }
      selectedMembership = membership;
      selectedTenantId = tenantId;
    } else {
      selectedTenantId = memberships[0].tenantId;
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      tenantId: selectedTenantId,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      tenant: {
        id: selectedMembership.tenant.id,
        name: selectedMembership.tenant.name,
        slug: selectedMembership.tenant.slug,
      },
      role: selectedMembership.role,
      memberships: memberships.map((m) => ({
        tenantId: m.tenantId,
        tenantName: m.tenant.name,
        tenantSlug: m.tenant.slug,
        role: m.role,
      })),
    };
  }

  async getProfile(userId: string, tenantId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const memberships = await this.membershipRepository.find({
      where: { userId: user.id },
      relations: ['tenant'],
    });

    const currentMembership = memberships.find((m) => m.tenantId === tenantId);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      currentTenant: currentMembership
        ? {
            id: currentMembership.tenant.id,
            name: currentMembership.tenant.name,
            slug: currentMembership.tenant.slug,
            role: currentMembership.role,
          }
        : null,
      memberships: memberships.map((m) => ({
        tenantId: m.tenantId,
        tenantName: m.tenant.name,
        tenantSlug: m.tenant.slug,
        role: m.role,
      })),
    };
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }
}
