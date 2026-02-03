import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Policy } from '../../entities/policy.entity';
import { PolicyRule } from '../../entities/policy-rule.entity';
import { PolicyAssignment } from '../../entities/policy-assignment.entity';
import { Membership } from '../../entities/membership.entity';
import { Connection } from '../../entities/connection.entity';
import { PolicyEngineService } from './policy-engine.service';
import { PoliciesService } from './policies.service';
import { PoliciesController } from './policies.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Policy,
      PolicyRule,
      PolicyAssignment,
      Membership,
      Connection,
    ]),
  ],
  controllers: [PoliciesController],
  providers: [PolicyEngineService, PoliciesService],
  exports: [PolicyEngineService, PoliciesService],
})
export class PoliciesModule {}
