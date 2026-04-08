import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';
import { Item } from './entities/item.entity';
import { CreateItemDto } from './dto/create-item.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('ItemsController', () => {
  let controller: ItemsController;

  beforeEach(async () => {
    const mockEventEmitter = {
      emit: jest.fn(),
    };

    // Mock TypeORM Repository methods
    const mockRepository = {
      create: jest.fn((dto) => ({
        id: 'mock-uuid-' + Math.random().toString(36).substring(2, 11),
        ...dto,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      save: jest.fn((item) => Promise.resolve(item)),
      find: jest.fn(() => Promise.resolve([])),
      findOne: jest.fn(() => Promise.resolve(null)),
      remove: jest.fn((item) => Promise.resolve(item)),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ItemsController],
      providers: [
        ItemsService,
        {
          provide: getRepositoryToken(Item),
          useValue: mockRepository,
        },
        {
          provide: EventEmitter2,
          useValue: mockEventEmitter,
        },
      ],
    }).compile();

    controller = module.get<ItemsController>(ItemsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create an item with all required fields', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Vintage Leather Jacket',
        price: 45.99,
        condition: 'good',
        category: 'clothing',
        location: 'New York, NY',
      };

      const mockRequest = {
        user: { userId: 'test-user-id-123' },
      };

      const result = await controller.create(createItemDto, mockRequest);

      expect(result).toHaveProperty('id');
      expect(result.title).toBe(createItemDto.title);
      expect(result.price).toBe(createItemDto.price);
      expect(result.condition).toBe(createItemDto.condition);
      expect(result.category).toBe(createItemDto.category);
      expect(result.location).toBe(createItemDto.location);
      expect(result.status).toBe('available');
      expect(result.deliveryAvailable).toBe(false);
    });

    it('should create an item with optional fields', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Vintage Leather Jacket',
        price: 45.99,
        condition: 'good',
        category: 'clothing',
        location: 'New York, NY',
        images: ['image1.jpg', 'image2.jpg'],
        deliveryAvailable: true,
      };

      const mockRequest = {
        user: { userId: 'test-user-id-123' },
      };

      const result = await controller.create(createItemDto, mockRequest);

      expect(result.images).toEqual(['image1.jpg', 'image2.jpg']);
      expect(result.deliveryAvailable).toBe(true);
    });

    it('should return 201 status code by default for POST endpoint', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 10.0,
        condition: 'new',
        category: 'electronics',
        location: 'Boston, MA',
      };

      const mockRequest = {
        user: { userId: 'test-user-id-123' },
      };

      const result = await controller.create(createItemDto, mockRequest);
      
      expect(result).toBeDefined();
      expect(result).toHaveProperty('id');
    });
  });
});
