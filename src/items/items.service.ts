import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { ItemsRepository, Item, ItemQueryFilters } from './items.repository';

@Injectable()
export class ItemsService {
  constructor(private readonly itemsRepository: ItemsRepository) {}

  async create(createItemDto: CreateItemDto): Promise<Item> {
    const item = {
      ...createItemDto,
      deliveryAvailable: createItemDto.deliveryAvailable ?? false,
      status: 'available' as const,
    };
    
    return this.itemsRepository.save(item);
  }

  async findAll(filters: ItemQueryFilters): Promise<Item[]> {
    return this.itemsRepository.findAll(filters);
  }

  async findOne(id: string): Promise<Item> {
    const item = await this.itemsRepository.findById(id);
    
    if (!item) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }
    
    return item;
  }

  async update(id: string, updateItemDto: UpdateItemDto): Promise<Item> {
    const existingItem = await this.itemsRepository.findById(id);
    
    if (!existingItem) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }
    
    const updatedItem = {
      ...existingItem,
      ...updateItemDto,
      updatedAt: new Date(),
    };
    
    return this.itemsRepository.save(updatedItem);
  }

  async remove(id: string): Promise<void> {
    const existingItem = await this.itemsRepository.findById(id);
    
    if (!existingItem) {
      throw new NotFoundException(`Item with ID ${id} not found`);
    }
    
    await this.itemsRepository.delete(id);
  }
}
