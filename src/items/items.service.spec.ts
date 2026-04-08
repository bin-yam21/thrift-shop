import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ItemsService } from './items.service';
import { CreateItemDto } from './dto/create-item.dto';
import { Item } from './entities/item.entity';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('ItemsService', () => {
  let service: ItemsService;
  let repository: Repository<Item>;
  let eventEmitter: EventEmitter2;

  beforeEach(async () => {
    const mockEventEmitter = {
      emit: jest.fn(),
    };

    // Mock TypeORM Repository methods
    const mockRepository = {
      create: jest.fn((dto) => ({
        id: 'mock-uuid-' + Math.random().toString(36).substr(2, 9),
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

    service = module.get<ItemsService>(ItemsService);
    repository = module.get<Repository<Item>>(getRepositoryToken(Item));
    eventEmitter = module.get<EventEmitter2>(EventEmitter2);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const testUserId = 'test-user-id-123';

    it('should set default status to "available"', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
      };

      const result = await service.create(createItemDto, testUserId);

      expect(result.status).toBe('available');
    });

    it('should set default deliveryAvailable to false when not provided', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
      };

      const result = await service.create(createItemDto, testUserId);

      expect(result.deliveryAvailable).toBe(false);
    });

    it('should preserve deliveryAvailable when provided as true', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
        deliveryAvailable: true,
      };

      const result = await service.create(createItemDto, testUserId);

      expect(result.deliveryAvailable).toBe(true);
    });

    it('should preserve deliveryAvailable when provided as false', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
        deliveryAvailable: false,
      };

      const result = await service.create(createItemDto, testUserId);

      expect(result.deliveryAvailable).toBe(false);
    });

    it('should return created item with all required fields', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Vintage Jacket',
        price: 45.99,
        condition: 'excellent',
        category: 'clothing',
        location: 'Los Angeles, CA',
      };

      const result = await service.create(createItemDto, testUserId);

      expect(result).toMatchObject({
        title: 'Vintage Jacket',
        price: 45.99,
        condition: 'excellent',
        category: 'clothing',
        location: 'Los Angeles, CA',
        status: 'available',
        deliveryAvailable: false,
      });
      expect(result.id).toBeDefined();
      expect(typeof result.id).toBe('string');
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });

    it('should include optional images when provided', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
        images: ['image1.jpg', 'image2.jpg'],
      };

      const result = await service.create(createItemDto, testUserId);

      expect(result.images).toEqual(['image1.jpg', 'image2.jpg']);
    });

    it('should generate unique IDs for different items', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
      };

      const result1 = await service.create(createItemDto, testUserId);
      const result2 = await service.create(createItemDto, testUserId);

      expect(result1.id).not.toBe(result2.id);
    });

    it('should set ownerId to the provided userId', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
      };

      const userId = 'test-user-id-456';
      const result = await service.create(createItemDto, userId);

      expect(result.ownerId).toBe(userId);
    });
  });
});
