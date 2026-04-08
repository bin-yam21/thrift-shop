import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface Item {
  id: string;
  title: string;
  price: number;
  condition: string;
  category: string;
  location: string;
  images?: string[];
  deliveryAvailable: boolean;
  status: 'available' | 'on hold' | 'sold';
  createdAt: Date;
  updatedAt: Date;
}

export interface ItemQueryFilters {
  category?: string;
  location?: string;
  deliveryAvailable?: boolean;
}

@Injectable()
export class ItemsRepository {
  private items: Map<string, Item> = new Map();

  async save(item: Partial<Item>): Promise<Item> {
    const now = new Date();
    const savedItem: Item = {
      ...item,
      id: item.id || randomUUID(),
      createdAt: item.createdAt || now,
      updatedAt: now,
    } as Item;
    
    this.items.set(savedItem.id, savedItem);
    return savedItem;
  }

  async findAll(filters: ItemQueryFilters): Promise<Item[]> {
    let items = Array.from(this.items.values());
    
    if (filters.category) {
      items = items.filter(item => item.category === filters.category);
    }
    
    if (filters.location) {
      items = items.filter(item => item.location === filters.location);
    }
    
    if (filters.deliveryAvailable !== undefined) {
      items = items.filter(item => item.deliveryAvailable === filters.deliveryAvailable);
    }
    
    return items;
  }

  async findById(id: string): Promise<Item | null> {
    return this.items.get(id) || null;
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }
}
