import {
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  IsEnum,
  IsArray,
  IsUUID,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { PolicyEffect, MembershipRole } from '../../../common/types/enums';

export class CreatePolicyDto {
  @ApiProperty({ example: 'Operator Access Policy' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Allows operators to access basic tools' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 100, default: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  priority?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdatePolicyDto extends PartialType(CreatePolicyDto) {}

export class CreatePolicyRuleDto {
  @ApiPropertyOptional({ description: 'Connection ID to match' })
  @IsOptional()
  @IsUUID()
  matchConnectionId?: string;

  @ApiPropertyOptional({ example: 'demo.*', description: 'Tool name pattern (glob)' })
  @IsOptional()
  @IsString()
  matchToolPattern?: string;

  @ApiPropertyOptional({ example: 'demo://docs/', description: 'Resource URI prefix' })
  @IsOptional()
  @IsString()
  matchResourcePrefix?: string;

  @ApiPropertyOptional({ example: 'invoke', description: 'Action type to match' })
  @IsOptional()
  @IsString()
  matchActionType?: string;

  @ApiProperty({ enum: PolicyEffect, example: PolicyEffect.ALLOW })
  @IsEnum(PolicyEffect)
  effect: PolicyEffect;

  @ApiPropertyOptional({
    enum: MembershipRole,
    isArray: true,
    example: [MembershipRole.OPERATOR, MembershipRole.ADMIN],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedRoles?: string[];

  @ApiPropertyOptional({
    example: ['production', 'staging'],
    description: 'Environment restrictions',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  envRestrictions?: string[];

  @ApiPropertyOptional({ example: 60, description: 'Rate limit per minute' })
  @IsOptional()
  @IsInt()
  @Min(1)
  rateLimitPerMin?: number;

  @ApiPropertyOptional({
    example: 2,
    description: 'Required approvals for REQUIRE_APPROVAL effect',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  requiredApprovals?: number;

  @ApiPropertyOptional({
    enum: MembershipRole,
    isArray: true,
    example: [MembershipRole.ADMIN, MembershipRole.OWNER],
    description: 'Roles that can approve',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredApproverRoles?: string[];
}

export class SimulatePolicyDto {
  @ApiProperty({ enum: ['USER', 'APIKEY'], example: 'USER' })
  @IsString()
  actorType: 'USER' | 'APIKEY';

  @ApiProperty({ description: 'User ID or API Key ID' })
  @IsUUID()
  actorId: string;

  @ApiPropertyOptional({ description: 'Actor role (required for USER)' })
  @IsOptional()
  @IsEnum(MembershipRole)
  actorRole?: MembershipRole;

  @ApiProperty({ description: 'Connection ID' })
  @IsUUID()
  connectionId: string;

  @ApiPropertyOptional({ example: 'demo.searchDocs', description: 'Tool name' })
  @IsOptional()
  @IsString()
  toolName?: string;

  @ApiPropertyOptional({ example: 'demo://docs/readme', description: 'Resource URI' })
  @IsOptional()
  @IsString()
  resourceUri?: string;

  @ApiPropertyOptional({ example: 'invoke', description: 'Action type' })
  @IsOptional()
  @IsString()
  actionType?: string;

  @ApiPropertyOptional({ example: 'production', description: 'Environment' })
  @IsOptional()
  @IsString()
  environment?: string;
}
