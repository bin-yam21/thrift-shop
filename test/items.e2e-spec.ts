import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { ItemsModule } from '../src/items/items.module';

describe('ItemsController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [ItemsModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    
    // Enable validation pipe for testing validation
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /items', () => {
    it('should create an item with all required fields and return 201', () => {
      return request(app.getHttpServer())
        .post('/items')
        .send({
          title: 'Vintage Leather Jacket',
          price: 45.99,
          condition: 'good',
          category: 'clothing',
          location: 'New York, NY',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body.title).toBe('Vintage Leather Jacket');
          expect(res.body.price).toBe(45.99);
          expect(res.body.condition).toBe('good');
          expect(res.body.category).toBe('clothing');
          expect(res.body.location).toBe('New York, NY');
          expect(res.body.status).toBe('available');
          expect(res.body.deliveryAvailable).toBe(false);
        });
    });

    it('should create an item with optional fields', () => {
      return request(app.getHttpServer())
        .post('/items')
        .send({
          title: 'Vintage Leather Jacket',
          price: 45.99,
          condition: 'good',
          category: 'clothing',
          location: 'New York, NY',
          images: ['image1.jpg', 'image2.jpg'],
          deliveryAvailable: true,
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.images).toEqual(['image1.jpg', 'image2.jpg']);
          expect(res.body.deliveryAvailable).toBe(true);
        });
    });

    it('should return 400 when title is missing', () => {
      return request(app.getHttpServer())
        .post('/items')
        .send({
          price: 45.99,
          condition: 'good',
          category: 'clothing',
          location: 'New York, NY',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('title should not be empty');
        });
    });

    it('should return 400 when price is not positive', () => {
      return request(app.getHttpServer())
        .post('/items')
        .send({
          title: 'Test Item',
          price: -10,
          condition: 'good',
          category: 'clothing',
          location: 'New York, NY',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('price must be a positive number');
        });
    });

    it('should return 400 when price is zero', () => {
      return request(app.getHttpServer())
        .post('/items')
        .send({
          title: 'Test Item',
          price: 0,
          condition: 'good',
          category: 'clothing',
          location: 'New York, NY',
        })
        .expect(400);
    });

    it('should return 400 when required fields are missing', () => {
      return request(app.getHttpServer())
        .post('/items')
        .send({
          title: 'Test Item',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
          expect(res.body.error).toBe('Bad Request');
        });
    });
  });
});
