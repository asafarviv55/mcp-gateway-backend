import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedactionProfile } from '../../entities/redaction-profile.entity';
import { RedactionAppliedLog } from '../../entities/redaction-applied-log.entity';
import { Membership } from '../../entities/membership.entity';
import { RedactionService } from './redaction.service';
import { RedactionController } from './redaction.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([RedactionProfile, RedactionAppliedLog, Membership]),
  ],
  controllers: [RedactionController],
  providers: [RedactionService],
  exports: [RedactionService],
})
export class RedactionModule {}
