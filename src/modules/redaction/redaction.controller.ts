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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { RedactionService } from './redaction.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentTenant, Roles } from '../../common/decorators';
import { MembershipRole } from '../../common/types/enums';

@ApiTags('redaction')
@ApiBearerAuth()
@Controller('redaction-profiles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RedactionController {
  constructor(private redactionService: RedactionService) {}

  @Get()
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'List redaction profiles' })
  async findAll(@CurrentTenant() tenantId: string) {
    return this.redactionService.findAllProfiles(tenantId);
  }

  @Post()
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Create redaction profile' })
  async create(
    @Body()
    body: {
      name: string;
      description?: string;
      patternsJson: {
        name: string;
        pattern: string;
        replacement: string;
        enabled: boolean;
      }[];
    },
    @CurrentTenant() tenantId: string,
  ) {
    return this.redactionService.createProfile(tenantId, body);
  }

  @Put(':id')
  @Roles(MembershipRole.ADMIN)
  @ApiOperation({ summary: 'Update redaction profile' })
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      patternsJson?: {
        name: string;
        pattern: string;
        replacement: string;
        enabled: boolean;
      }[];
      isActive?: boolean;
    },
    @CurrentTenant() tenantId: string,
  ) {
    return this.redactionService.updateProfile(id, tenantId, body);
  }

  @Delete(':id')
  @Roles(MembershipRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete redaction profile' })
  async delete(@Param('id') id: string, @CurrentTenant() tenantId: string) {
    await this.redactionService.deleteProfile(id, tenantId);
  }
}
