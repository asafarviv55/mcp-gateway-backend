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
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentTenant, CurrentUser, Roles } from '../../common/decorators';
import { MembershipRole } from '../../common/types/enums';

class CreateProjectDto {
  @ApiProperty({ example: 'My Project' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Project description' })
  @IsOptional()
  @IsString()
  description?: string;
}

class CreateApiKeyDto {
  @ApiProperty({ example: 'Production API Key' })
  @IsString()
  name: string;
}

@ApiTags('projects')
@ApiBearerAuth()
@Controller('projects')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectsController {
  constructor(private projectsService: ProjectsService) {}

  @Get()
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'List all projects' })
  async findAll(@CurrentTenant() tenantId: string) {
    return this.projectsService.findAll(tenantId);
  }

  @Get(':id')
  @Roles(MembershipRole.VIEWER)
  @ApiOperation({ summary: 'Get project by ID' })
  async findOne(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    return this.projectsService.findOne(id, tenantId);
  }

  @Post()
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Create new project' })
  async create(
    @Body() dto: CreateProjectDto,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    return this.projectsService.create(
      tenantId,
      dto.name,
      dto.description,
      userId,
      req.correlationId,
    );
  }

  @Put(':id')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Update project' })
  async update(
    @Param('id') id: string,
    @Body() dto: CreateProjectDto,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    return this.projectsService.update(
      id,
      tenantId,
      dto,
      userId,
      req.correlationId,
    );
  }

  @Delete(':id')
  @Roles(MembershipRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete project' })
  async delete(
    @Param('id') id: string,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    await this.projectsService.delete(id, tenantId, userId, req.correlationId);
  }

  // API Keys
  @Get(':id/api-keys')
  @Roles(MembershipRole.OPERATOR)
  @ApiOperation({ summary: 'List API keys for project' })
  async getApiKeys(
    @Param('id') id: string,
    @CurrentTenant() tenantId: string,
  ) {
    return this.projectsService.getApiKeys(id, tenantId);
  }

  @Post(':id/api-keys')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({
    summary: 'Create API key (returns plain key only once)',
  })
  async createApiKey(
    @Param('id') id: string,
    @Body() dto: CreateApiKeyDto,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    return this.projectsService.createApiKey(
      id,
      tenantId,
      dto.name,
      userId,
      req.correlationId,
    );
  }
}

@ApiTags('api-keys')
@ApiBearerAuth()
@Controller('api-keys')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ApiKeysController {
  constructor(private projectsService: ProjectsService) {}

  @Delete(':id')
  @Roles(MembershipRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke API key' })
  async revoke(
    @Param('id') id: string,
    @CurrentTenant() tenantId: string,
    @CurrentUser('id') userId: string,
    @Req() req: Request,
  ) {
    await this.projectsService.revokeApiKey(
      id,
      tenantId,
      userId,
      req.correlationId,
    );
  }
}
