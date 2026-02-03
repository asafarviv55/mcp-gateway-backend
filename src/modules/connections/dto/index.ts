import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsUrl,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ConnectionType } from '../../../common/types/enums';

export class CreateConnectionDto {
  @ApiProperty({ example: 'Demo Local Server' })
  @IsString()
  name: string;

  @ApiProperty({ enum: ConnectionType, example: ConnectionType.DEMO_LOCAL })
  @IsEnum(ConnectionType)
  type: ConnectionType;

  @ApiPropertyOptional({ example: 'http://localhost:8080' })
  @IsOptional()
  @IsUrl()
  baseUrl?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Additional configuration as JSON' })
  @IsOptional()
  @IsObject()
  config?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Secret/API key for the connection (stored encrypted)' })
  @IsOptional()
  @IsString()
  secret?: string;
}

export class UpdateConnectionDto extends PartialType(CreateConnectionDto) {}
