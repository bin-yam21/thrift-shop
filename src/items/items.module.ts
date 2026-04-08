import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';
import { Item } from './entities/item.entity';
import { OwnershipGuard } from '../auth/guards/ownership.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Item]),
    EventEmitterModule.forRoot(),
  ],
  controllers: [ItemsController],
  providers: [ItemsService, OwnershipGuard, RolesGuard],
  exports: [ItemsService],
})
export class ItemsModule {}
