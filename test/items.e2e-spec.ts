import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { ItemsModule } from '../src/items/items.module';
import { AuthModule } from '../src/auth/auth.module';
import { UsersModule } from '../src/users/users.module';
import { Item } from '../src/items/entities/item.entity';
import { User } from '../src/users/entities/user.entity';
import { DataSource } from 'typeorm';

describe('ItemsController (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  // Helper function to get JWT token
  const getAuthToken = async (role: string = 'seller'): Promise<string> => {
    const registerResponse = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Test User',
        email: `test-${Date.now()}@example.com`,
        password: 'password123',
        role: role,
      });

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: registerResponse.body.email,
        password: 'password123',
      });

    return loginResponse.body.access_token;
  };

  beforeEach(async () => {
    try {
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
          }),
          TypeOrmModule.forRoot({
            type: 'postgres',
            host: process.env.TEST_DB_HOST || process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.TEST_DB_PORT || process.env.DB_PORT || '5432', 10),
            username: process.env.TEST_DB_USERNAME || process.env.DB_USERNAME || 'postgres',
            password: String(process.env.TEST_DB_PASSWORD || process.env.DB_PASSWORD || ''),
            database: process.env.TEST_DB_NAME || 'thrift-store-test',
            entities: [Item, User],
            synchronize: true,
            dropSchema: true,
            retryAttempts: 2,
            retryDelay: 1000,
            connectTimeoutMS: 10000,
          }),
          ItemsModule,
          AuthModule,
          UsersModule,
        ],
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
      
      // Get the data source for database operations
      dataSource = app.get(DataSource);
    } catch (error) {
      console.error('Failed to initialize test application:', error.message);
      console.error('Make sure the test database exists. Run: node scripts/setup-test-db.js');
      throw error;
    }
  }, 30000);

  afterEach(async () => {
    try {
      // Clear all data from the database in correct order (child tables first)
      if (dataSource && dataSource.isInitialized) {
        await dataSource.query('DELETE FROM items');
        await dataSource.query('DELETE FROM users');
      }
    } catch (error) {
      console.error('Error clearing database:', error.message);
    }
    
    // Close the app if it was initialized
    if (app) {
      await app.close();
    }
  });

  describe('POST /items', () => {
    it('should create an item with all required fields and return 201', async () => {
      const token = await getAuthToken();
      
      return request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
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
          expect(res.body).toHaveProperty('ownerId');
        });
    });

    it('should create an item with optional fields', async () => {
      const token = await getAuthToken();
      
      return request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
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

    it('should return 401 when creating item without authentication', () => {
      return request(app.getHttpServer())
        .post('/items')
        .send({
          title: 'Test Item',
          price: 10.0,
          condition: 'new',
          category: 'electronics',
          location: 'Boston, MA',
        })
        .expect(401);
    });

    it('should return 400 when title is missing', async () => {
      const token = await getAuthToken();
      
      return request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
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

    it('should return 400 when price is not positive', async () => {
      const token = await getAuthToken();
      
      return request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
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

    it('should return 400 when price is zero', async () => {
      const token = await getAuthToken();
      
      return request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Test Item',
          price: 0,
          condition: 'good',
          category: 'clothing',
          location: 'New York, NY',
        })
        .expect(400);
    });

    it('should return 400 when required fields are missing', async () => {
      const token = await getAuthToken();
      
      return request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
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

  describe('GET /items', () => {
    it('should return all items', async () => {
      const token = await getAuthToken();
      
      // Create a few items first
      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Item 1',
          price: 10.0,
          condition: 'new',
          category: 'electronics',
          location: 'Boston, MA',
        });

      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Item 2',
          price: 20.0,
          condition: 'used',
          category: 'clothing',
          location: 'New York, NY',
        });

      return request(app.getHttpServer())
        .get('/items')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBe(2);
        });
    });

    it('should filter items by category', async () => {
      const token = await getAuthToken();
      
      // Create items with different categories
      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Electronics Item',
          price: 100.0,
          condition: 'new',
          category: 'electronics',
          location: 'Boston, MA',
        });

      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Clothing Item',
          price: 50.0,
          condition: 'used',
          category: 'clothing',
          location: 'New York, NY',
        });

      return request(app.getHttpServer())
        .get('/items?category=electronics')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBe(1);
          expect(res.body[0].category).toBe('electronics');
        });
    });

    it('should filter items by location', async () => {
      const token = await getAuthToken();
      
      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Boston Item',
          price: 30.0,
          condition: 'new',
          category: 'electronics',
          location: 'Boston, MA',
        });

      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'NYC Item',
          price: 40.0,
          condition: 'used',
          category: 'clothing',
          location: 'New York, NY',
        });

      return request(app.getHttpServer())
        .get('/items?location=Boston, MA')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBe(1);
          expect(res.body[0].location).toBe('Boston, MA');
        });
    });

    it('should filter items by deliveryAvailable', async () => {
      const token = await getAuthToken();
      
      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Delivery Item',
          price: 25.0,
          condition: 'new',
          category: 'electronics',
          location: 'Boston, MA',
          deliveryAvailable: true,
        });

      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'No Delivery Item',
          price: 15.0,
          condition: 'used',
          category: 'clothing',
          location: 'New York, NY',
          deliveryAvailable: false,
        });

      return request(app.getHttpServer())
        .get('/items?deliveryAvailable=true')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBe(1);
          expect(res.body[0].deliveryAvailable).toBe(true);
        });
    });

    it('should combine multiple filters', async () => {
      const token = await getAuthToken();
      
      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Matching Item',
          price: 50.0,
          condition: 'new',
          category: 'electronics',
          location: 'Boston, MA',
          deliveryAvailable: true,
        });

      await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Non-matching Item',
          price: 30.0,
          condition: 'used',
          category: 'clothing',
          location: 'New York, NY',
          deliveryAvailable: false,
        });

      return request(app.getHttpServer())
        .get('/items?category=electronics&location=Boston, MA&deliveryAvailable=true')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBe(1);
          expect(res.body[0].category).toBe('electronics');
          expect(res.body[0].location).toBe('Boston, MA');
          expect(res.body[0].deliveryAvailable).toBe(true);
        });
    });

    it('should return empty array when no items match filters', () => {
      return request(app.getHttpServer())
        .get('/items?category=nonexistent')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBe(0);
        });
    });
  });

  describe('GET /items/:id', () => {
    it('should return an item by id', async () => {
      const token = await getAuthToken();
      
      // Create an item first
      const createResponse = await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Test Item',
          price: 25.99,
          condition: 'good',
          category: 'electronics',
          location: 'Boston, MA',
        });

      const itemId = createResponse.body.id;

      return request(app.getHttpServer())
        .get(`/items/${itemId}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.id).toBe(itemId);
          expect(res.body.title).toBe('Test Item');
          expect(res.body.price).toBe(25.99);
          expect(res.body.condition).toBe('good');
          expect(res.body.category).toBe('electronics');
          expect(res.body.location).toBe('Boston, MA');
        });
    });

    it('should include owner information when item has an owner', async () => {
      const token = await getAuthToken();
      
      // Create an item with authentication (will have ownerId)
      const createResponse = await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Item with Owner',
          price: 35.99,
          condition: 'new',
          category: 'electronics',
          location: 'Seattle, WA',
        });

      const itemId = createResponse.body.id;
      const ownerId = createResponse.body.ownerId;

      return request(app.getHttpServer())
        .get(`/items/${itemId}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.id).toBe(itemId);
          expect(res.body.ownerId).toBe(ownerId);
          // Verify owner relation is included
          expect(res.body).toHaveProperty('owner');
          expect(res.body.owner).toBeDefined();
          expect(res.body.owner.id).toBe(ownerId);
          expect(res.body.owner).toHaveProperty('name');
          expect(res.body.owner).toHaveProperty('email');
          // Verify password is not included in owner object
          expect(res.body.owner).not.toHaveProperty('password');
        });
    });

    it('should return 404 when item not found', () => {
      const nonExistentId = '123e4567-e89b-12d3-a456-426614174000';
      return request(app.getHttpServer())
        .get(`/items/${nonExistentId}`)
        .expect(404)
        .expect((res) => {
          expect(res.body.statusCode).toBe(404);
          expect(res.body.message).toContain('Item with ID');
          expect(res.body.message).toContain('not found');
        });
    });

    it('should return 400 when id is not a valid UUID', () => {
      return request(app.getHttpServer())
        .get('/items/invalid-uuid')
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
          expect(res.body.message).toContain('Validation failed');
        });
    });
  });

  describe('PATCH /items/:id', () => {
    it('should update an item and return 200', async () => {
      const token = await getAuthToken();
      
      // Create an item first
      const createResponse = await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Original Title',
          price: 25.99,
          condition: 'good',
          category: 'electronics',
          location: 'Boston, MA',
        });

      const itemId = createResponse.body.id;

      return request(app.getHttpServer())
        .patch(`/items/${itemId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated Title',
          price: 30.99,
          status: 'on hold',
        })
        .expect(200)
        .expect((res) => {
          console.log('Response body:', JSON.stringify(res.body, null, 2));
          expect(res.body.id).toBe(itemId);
          expect(res.body.title).toBe('Updated Title');
          expect(res.body.price).toBe(30.99);
          expect(res.body.status).toBe('on hold');
          // Verify unchanged fields are preserved
          expect(res.body.condition).toBe('good');
          expect(res.body.category).toBe('electronics');
          expect(res.body.location).toBe('Boston, MA');
        });
    });

    it('should return 404 when updating non-existent item', async () => {
      const token = await getAuthToken();
      const nonExistentId = '123e4567-e89b-12d3-a456-426614174000';
      return request(app.getHttpServer())
        .patch(`/items/${nonExistentId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated Title',
        })
        .expect(404)
        .expect((res) => {
          expect(res.body.statusCode).toBe(404);
          expect(res.body.message).toContain('Item with ID');
          expect(res.body.message).toContain('not found');
        });
    });

    it('should return 400 when price is not positive', async () => {
      const token = await getAuthToken();
      
      // Create an item first
      const createResponse = await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Test Item',
          price: 25.99,
          condition: 'good',
          category: 'electronics',
          location: 'Boston, MA',
        });

      const itemId = createResponse.body.id;

      return request(app.getHttpServer())
        .patch(`/items/${itemId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          price: -10,
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('price must be a positive number');
        });
    });

    it('should return 400 when status is invalid', async () => {
      const token = await getAuthToken();
      
      // Create an item first
      const createResponse = await request(app.getHttpServer())
        .post('/items')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Test Item',
          price: 25.99,
          condition: 'good',
          category: 'electronics',
          location: 'Boston, MA',
        });

      const itemId = createResponse.body.id;

      return request(app.getHttpServer())
        .patch(`/items/${itemId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          status: 'invalid-status',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
          expect(res.body.error).toBe('Bad Request');
        });
    });

    it('should return 404 when id is not a valid UUID', async () => {
      const token = await getAuthToken();
      return request(app.getHttpServer())
        .patch('/items/invalid-uuid')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated Title',
        })
        .expect(404)
        .expect((res) => {
          expect(res.body.statusCode).toBe(404);
          expect(res.body.message).toContain('Item not found');
        });
    });
  });
});
