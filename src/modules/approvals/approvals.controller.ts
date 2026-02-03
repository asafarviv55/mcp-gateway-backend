import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { ApprovalsService } from './approvals.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentTenant, CurrentUser, Roles } from '../../common/decorators';
import { MembershipRole, ApprovalStatus } from '../../common/types/enums';

@ApiTags('approvals')
@ApiBearerAuth()
@Controller('approvals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ApprovalsController {
  constructor(private approvalsService: ApprovalsService) {}

  @Get()
  @Roles(MembershipRole.OPERATOR)
  @ApiOperation({ summary: 'List approval requests' })
  @ApiQuery({ name: 'status', required: false, enum: ApprovalStatus })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  async findAll(
    @CurrentTenant() tenantId: string,
    @Query('status') status?: ApprovalStatus,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.approvalsService.findAll(tenantId, {
      status,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get(':id')
  @Roles(MembershipRole.OPERATOR)
  @ApiOperation({ summary: 'Get approval request details' })
  async findOne(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    return this.approvalsService.findOne(id, tenantId);
  }

  @Post(':id/approve')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Approve a request' })
  async approve(
    @Param('id') id: string,
    @Body() body: { reason?: string },
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    return this.approvalsService.approve(
      id,
      tenantId,
      userId,
      body.reason,
      req.correlationId,
    );
  }

  @Post(':id/reject')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Reject a request' })
  async reject(
    @Param('id') id: string,
    @Body() body: { reason: string },
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    return this.approvalsService.reject(
      id,
      tenantId,
      userId,
      body.reason,
      req.correlationId,
    );
  }
}
