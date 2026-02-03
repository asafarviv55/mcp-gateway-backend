import {
  IsString,
  IsOptional,
  IsUUID,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InvokeDto {
  @ApiProperty({ description: 'Connection ID' })
  @IsUUID()
  connectionId: string;

  @ApiProperty({ example: 'demo.searchDocs', description: 'Tool name to invoke' })
  @IsString()
  toolName: string;

  @ApiPropertyOptional({ description: 'Input parameters for the tool' })
  @IsOptional()
  @IsObject()
  inputJson?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Project ID (optional)' })
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({ description: 'Resource URI (for resource-related operations)' })
  @IsOptional()
  @IsString()
  resourceUri?: string;

  @ApiPropertyOptional({ description: 'Action type (default: invoke)' })
  @IsOptional()
  @IsString()
  actionType?: string;
}

export class ToolsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by connection ID' })
  @IsOptional()
  @IsUUID()
  connectionId?: string;

  @ApiPropertyOptional({ description: 'Search by tool name or description' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by sensitive flag' })
  @IsOptional()
  isSensitive?: boolean;
}

export class ResourcesQueryDto {
  @ApiPropertyOptional({ description: 'Filter by connection ID' })
  @IsOptional()
  @IsUUID()
  connectionId?: string;

  @ApiPropertyOptional({ description: 'Filter by URI prefix' })
  @IsOptional()
  @IsString()
  uriPrefix?: string;
}
