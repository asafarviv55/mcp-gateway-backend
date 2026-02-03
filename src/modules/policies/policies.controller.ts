import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { PoliciesService } from './policies.service';
import { PolicyEngineService } from './policy-engine.service';
import {
  CreatePolicyDto,
  UpdatePolicyDto,
  CreatePolicyRuleDto,
  SimulatePolicyDto,
} from './dto';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentTenant, Roles } from '../../common/decorators';
import { MembershipRole } from '../../common/types/enums';

@ApiTags('policies')
@ApiBearerAuth()
@Controller('policies')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PoliciesController {
  constructor(
    private policiesService: PoliciesService,
    private policyEngine: PolicyEngineService,
  ) {}

  @Get()
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List all policies for tenant' })
  async findAll(@CurrentTenant() tenantId: string) {
    return this.policiesService.findAll(tenantId);
  }

  @Get(':id')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'Get policy by ID' })
  @ApiParam({ name: 'id', type: 'string' })
  async findOne(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    return this.policiesService.findOne(id, tenantId);
  }

  @Post()
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Create new policy' })
  async create(
    @Body() dto: CreatePolicyDto,
    @CurrentTenant() tenantId: string,
  ) {
    return this.policiesService.create(tenantId, dto);
  }

  @Put(':id')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Update policy' })
  @ApiParam({ name: 'id', type: 'string' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePolicyDto,
    @CurrentTenant() tenantId: string,
  ) {
    return this.policiesService.update(id, tenantId, dto);
  }

  @Delete(':id')
  @Roles(MembershipRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete policy' })
  @ApiParam({ name: 'id', type: 'string' })
  async delete(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    await this.policiesService.delete(id, tenantId);
  }

  // Policy Rules
  @Get(':id/rules')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'Get rules for policy' })
  @ApiParam({ name: 'id', type: 'string' })
  async getRules(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    return this.policiesService.getRules(id, tenantId);
  }

  @Post(':id/rules')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Add rule to policy' })
  @ApiParam({ name: 'id', type: 'string' })
  async createRule(
    @Param('id') id: string,
    @Body() dto: CreatePolicyRuleDto,
    @CurrentTenant() tenantId: string,
  ) {
    return this.policiesService.createRule(id, tenantId, dto);
  }

  @Delete(':id/rules/:ruleId')
  @Roles(MembershipRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete rule from policy' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiParam({ name: 'ruleId', type: 'string' })
  async deleteRule(
    @Param('id') id: string,
    @Param('ruleId') ruleId: string,
    @CurrentTenant() tenantId: string,
  ) {
    await this.policiesService.deleteRule(id, ruleId, tenantId);
  }

  // Policy Simulation
  @Post('simulate')
  @Roles(MembershipRole.OPERATOR)
  @ApiOperation({ summary: 'Simulate policy evaluation' })
  async simulate(
    @Body() dto: SimulatePolicyDto,
    @CurrentTenant() tenantId: string,
  ) {
    const context = {
      actor: {
        type: dto.actorType,
        id: dto.actorId,
        role: dto.actorRole,
        tenantId,
      },
      tenantId,
      connectionId: dto.connectionId,
      toolName: dto.toolName,
      resourceUri: dto.resourceUri,
      actionType: dto.actionType,
      environment: dto.environment,
    };

    return this.policyEngine.simulate(context);
  }
}
