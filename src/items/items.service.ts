import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { Item } from './entities/item.entity';

export interface ItemQueryFilters {
  category?: string;
  location?: string;
  deliveryAvailable?: boolean;
  condition?: string;
  status?: string;
}

@Injectable()
export class ItemsService {
  constructor(
    @InjectRepository(Item)
    private readonly itemsRepository: Repository<Item>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(createItemDto: CreateItemDto, userId: string): Promise<Item> {
    const item = this.itemsRepository.create({
      ...createItemDto,
      deliveryAvailable: createItemDto.deliveryAvailable ?? false,
      status: 'available',
      ownerId: userId,
    });
    
    const createdItem = await this.itemsRepository.save(item);
    
    // Emit event hook (non-blocking)
    try {
      this.eventEmitter.emit('item.created', createdItem);
    } catch (error) {
      // Log error but don't fail the operation
      console.error('Failed to emit item.created event:', error);
    }
    
    return createdItem;
  }

  async findAll(filters: ItemQueryFilters): Promise<Item[]> {
    const where: any = {};
    
    if (filters.category) where.category = filters.category;
    if (filters.location) where.location = filters.location;
    if (filters.deliveryAvailable !== undefined) {
      where.deliveryAvailable = filters.deliveryAvailable;
    }
    if (filters.condition) where.condition = filters.condition;
    if (filters.status) where.status = filters.status;
    
    return this.itemsRepository.find({ where });
  }

  async findOne(id: string): Promise<Item> {
    const item = await this.itemsRepository.findOne({ 
      where: { id },
      relations: ['owner']
    });
    
    if (!item) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }
    
    return item;
  }

  async update(id: string, updateItemDto: UpdateItemDto): Promise<Item> {
    const existingItem = await this.itemsRepository.findOne({ where: { id } });
    
    if (!existingItem) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }
    
    // Filter out undefined values to preserve existing fields
    const updates = Object.entries(updateItemDto).reduce((acc, [key, value]) => {
      if (value !== undefined) {
        acc[key] = value;
      }
      return acc;
    }, {} as Partial<UpdateItemDto>);
    
    const updatedItem = {
      ...existingItem,
      ...updates,
    };
    
    const savedItem = await this.itemsRepository.save(updatedItem);
    
    // Emit event hook (non-blocking)
    try {
      this.eventEmitter.emit('item.updated', savedItem);
    } catch (error) {
      // Log error but don't fail the operation
      console.error('Failed to emit item.updated event:', error);
    }
    
    return savedItem;
  }

  async remove(id: string): Promise<void> {
    const existingItem = await this.itemsRepository.findOne({ where: { id } });
    
    if (!existingItem) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }
    
    await this.itemsRepository.remove(existingItem);
    
    // Emit event hook (non-blocking)
    try {
      this.eventEmitter.emit('item.deleted', id);
    } catch (error) {
      // Log error but don't fail the operation
      console.error('Failed to emit item.deleted event:', error);
    }
  }
}
