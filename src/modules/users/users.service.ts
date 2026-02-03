import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../entities/user.entity';
import { Membership } from '../../entities/membership.entity';
import { MembershipRole, hasRole } from '../../common/types/enums';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Membership)
    private membershipRepository: Repository<Membership>,
  ) {}

  async findAllInTenant(tenantId: string): Promise<
    {
      user: User;
      membership: Membership;
    }[]
  > {
    const memberships = await this.membershipRepository.find({
      where: { tenantId },
      relations: ['user'],
      order: { role: 'ASC' },
    });

    return memberships.map((m) => ({
      user: m.user,
      membership: m,
    }));
  }

  async findMembership(
    membershipId: string,
    tenantId: string,
  ): Promise<Membership> {
    const membership = await this.membershipRepository.findOne({
      where: { id: membershipId, tenantId },
      relations: ['user'],
    });

    if (!membership) {
      throw new NotFoundException('Membership not found');
    }

    return membership;
  }

  async updateMembershipRole(
    membershipId: string,
    tenantId: string,
    newRole: MembershipRole,
    actorUserId: string,
  ): Promise<Membership> {
    const membership = await this.findMembership(membershipId, tenantId);

    // Get actor's membership to verify permissions
    const actorMembership = await this.membershipRepository.findOne({
      where: { userId: actorUserId, tenantId },
    });

    if (!actorMembership) {
      throw new ForbiddenException('No membership found for actor');
    }

    // Can only modify roles lower than your own
    if (!hasRole(actorMembership.role, membership.role)) {
      throw new ForbiddenException('Cannot modify a user with equal or higher role');
    }

    // Cannot assign a role higher than your own
    if (!hasRole(actorMembership.role, newRole)) {
      throw new ForbiddenException('Cannot assign a role higher than your own');
    }

    // Cannot change your own role
    if (membership.userId === actorUserId) {
      throw new ForbiddenException('Cannot change your own role');
    }

    membership.role = newRole;
    return this.membershipRepository.save(membership);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { email } });
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }
}
