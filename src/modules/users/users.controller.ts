import { Controller, Get, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentTenant, CurrentUser, Roles } from '../../common/decorators';
import { MembershipRole } from '../../common/types/enums';

class UpdateMembershipDto {
  @ApiProperty({ enum: MembershipRole })
  @IsEnum(MembershipRole)
  role: MembershipRole;
}

@ApiTags('users')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('users')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List users in current tenant' })
  async findAll(@CurrentTenant() tenantId: string) {
    return this.usersService.findAllInTenant(tenantId);
  }

  @Patch('memberships/:id')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Update membership role' })
  async updateMembership(
    @Param('id') id: string,
    @Body() dto: UpdateMembershipDto,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') actorUserId: string,
  ) {
    return this.usersService.updateMembershipRole(
      id,
      tenantId,
      dto.role,
      actorUserId,
    );
  }
}
