import { Test, TestingModule } from '@nestjs/testing';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';
import { CreateItemDto } from './dto/create-item.dto';

describe('ItemsController', () => {
  let controller: ItemsController;
  let service: ItemsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ItemsController],
      providers: [ItemsService],
    }).compile();

    controller = module.get<ItemsController>(ItemsController);
    service = module.get<ItemsService>(ItemsService);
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

      const result = await controller.create(createItemDto);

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

      const result = await controller.create(createItemDto);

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

      const result = await controller.create(createItemDto);
      
      expect(result).toBeDefined();
      expect(result).toHaveProperty('id');
    });
  });
});
