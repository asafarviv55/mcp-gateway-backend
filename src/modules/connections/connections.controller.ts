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
import { ConnectionsService } from './connections.service';
import { CreateConnectionDto, UpdateConnectionDto } from './dto';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentTenant, CurrentUser, Roles } from '../../common/decorators';
import { MembershipRole } from '../../common/types/enums';

@ApiTags('connections')
@ApiBearerAuth()
@Controller('connections')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ConnectionsController {
  constructor(private connectionsService: ConnectionsService) {}

  @Get()
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List all connections for tenant' })
  async findAll(@CurrentTenant() tenantId: string) {
    return this.connectionsService.findAll(tenantId);
  }

  @Get(':id')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'Get connection by ID' })
  @ApiParam({ name: 'id', type: 'string' })
  async findOne(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    return this.connectionsService.findOne(id, tenantId);
  }

  @Post()
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Create new connection' })
  async create(
    @Body() dto: CreateConnectionDto,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.connectionsService.create(tenantId, dto, userId);
  }

  @Put(':id')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Update connection' })
  @ApiParam({ name: 'id', type: 'string' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateConnectionDto,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.connectionsService.update(id, tenantId, dto, userId);
  }

  @Delete(':id')
  @Roles(MembershipRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete connection' })
  @ApiParam({ name: 'id', type: 'string' })
  async delete(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    await this.connectionsService.delete(id, tenantId);
  }

  @Post(':id/discover')
  @Roles(MembershipRole.OPERATOR)
  @ApiOperation({ summary: 'Discover tools and resources from connection' })
  @ApiParam({ name: 'id', type: 'string' })
  async discover(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    return this.connectionsService.discover(id, tenantId);
  }

  @Get(':id/tools')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List tools for connection' })
  @ApiParam({ name: 'id', type: 'string' })
  async getTools(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    return this.connectionsService.getTools(id, tenantId);
  }

  @Get(':id/resources')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List resources for connection' })
  @ApiParam({ name: 'id', type: 'string' })
  async getResources(
    @Param('id') id: string,
    @CurrentTenant() tenantId: string,
  ) {
    return this.connectionsService.getResources(id, tenantId);
  }
}
