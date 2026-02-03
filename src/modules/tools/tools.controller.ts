import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Param,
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
import { ToolsService } from './tools.service';
import { InvokeService } from './invoke.service';
import { InvokeDto, ToolsQueryDto, ResourcesQueryDto } from './dto';
import { CombinedAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentTenant, CurrentUser, Roles } from '../../common/decorators';
import { MembershipRole } from '../../common/types/enums';

@ApiTags('tools')
@ApiBearerAuth()
@Controller()
@UseGuards(CombinedAuthGuard, RolesGuard)
export class ToolsController {
  constructor(
    private toolsService: ToolsService,
    private invokeService: InvokeService,
  ) {}

  @Get('tools')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List all available tools across connections' })
  @ApiQuery({ name: 'connectionId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'isSensitive', required: false, type: Boolean })
  async findAllTools(
    @CurrentTenant() tenantId: string,
    @Query() query: ToolsQueryDto,
  ) {
    return this.toolsService.findAllTools(tenantId, query);
  }

  @Get('resources')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List all available resources across connections' })
  @ApiQuery({ name: 'connectionId', required: false })
  @ApiQuery({ name: 'uriPrefix', required: false })
  async findAllResources(
    @CurrentTenant() tenantId: string,
    @Query() query: ResourcesQueryDto,
  ) {
    return this.toolsService.findAllResources(tenantId, query);
  }

  @Post('invoke')
  @Roles(MembershipRole.OPERATOR)
  @ApiOperation({ summary: 'Invoke a tool through the gateway' })
  async invoke(
    @Body() dto: InvokeDto,
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: any,
    @Req() req: Request,
  ) {
    const actor = {
      type: user.type as 'USER' | 'APIKEY',
      id: user.id,
      userId: user.type === 'USER' ? user.id : undefined,
      apiKeyId: user.type === 'APIKEY' ? user.id : undefined,
    };

    return this.invokeService.invoke(tenantId, dto, actor, req.correlationId);
  }

  @Get('tool-calls/:id')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'Get tool call details by ID' })
  async getToolCall(
    @Param('id') id: string,
    @CurrentTenant() tenantId: string,
  ) {
    return this.invokeService.getToolCall(id, tenantId);
  }

  @Get('tool-calls')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List tool call history' })
  @ApiQuery({ name: 'connectionId', required: false })
  @ApiQuery({ name: 'toolName', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  async getToolCallHistory(
    @CurrentTenant() tenantId: string,
    @Query('connectionId') connectionId?: string,
    @Query('toolName') toolName?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.toolsService.getToolCallHistory(tenantId, {
      connectionId,
      toolName,
      status,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }
}
