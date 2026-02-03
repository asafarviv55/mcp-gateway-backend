import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Connection } from '../../entities/connection.entity';
import { ConnectionSecret } from '../../entities/connection-secret.entity';
import { ToolCatalog } from '../../entities/tool-catalog.entity';
import { ResourceCatalog } from '../../entities/resource-catalog.entity';
import { Membership } from '../../entities/membership.entity';
import { ConnectionsService } from './connections.service';
import { ConnectionsController } from './connections.controller';
import { AdaptersModule } from '../../adapters/adapters.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Connection,
      ConnectionSecret,
      ToolCatalog,
      ResourceCatalog,
      Membership,
    ]),
    AdaptersModule,
  ],
  controllers: [ConnectionsController],
  providers: [ConnectionsService],
  exports: [ConnectionsService],
})
export class ConnectionsModule {}
