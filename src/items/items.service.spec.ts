import { Test, TestingModule } from '@nestjs/testing';
import { ItemsService } from './items.service';
import { CreateItemDto } from './dto/create-item.dto';

describe('ItemsService', () => {
  let service: ItemsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ItemsService],
    }).compile();

    service = module.get<ItemsService>(ItemsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should set default status to "available"', async () => {
      const createItemDto: CreateItemDto = {
        title: 'Test Item',
        price: 29.99,
        condition: 'good',
        category: 'electronics',
        location: 'New York, NY',
      };

      const result = await service.create(createItemDto);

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

      const result = await service.create(createItemDto);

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

      const result = await service.create(createItemDto);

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

      const result = await service.create(createItemDto);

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

      const result = await service.create(createItemDto);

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

      const result = await service.create(createItemDto);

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

      const result1 = await service.create(createItemDto);
      const result2 = await service.create(createItemDto);

      expect(result1.id).not.toBe(result2.id);
    });
  });
});
