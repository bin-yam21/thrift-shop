import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../src/auth/auth.module';
import { UsersModule } from '../src/users/users.module';
import { User } from '../src/users/entities/user.entity';
import { Item } from '../src/items/entities/item.entity';
import { DataSource } from 'typeorm';

describe('AuthController (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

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
            entities: [User, Item],
            synchronize: true,
            dropSchema: true,
            retryAttempts: 2,
            retryDelay: 1000,
            connectTimeoutMS: 10000,
          }),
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

  describe('POST /auth/register', () => {
    it('should register a new user with valid data and return 201', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body.name).toBe('John Doe');
          expect(res.body.email).toBe('john@example.com');
          expect(res.body).toHaveProperty('createdAt');
          expect(res.body).not.toHaveProperty('password');
        });
    });

    it('should return 409 when registering with duplicate email', async () => {
      // Register first user
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
        });

      // Try to register with same email
      return request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Jane Doe',
          email: 'john@example.com',
          password: 'password456',
        })
        .expect(409)
        .expect((res) => {
          expect(res.body.statusCode).toBe(409);
          expect(res.body.message).toContain('Email already registered');
        });
    });

    it('should return 400 when name is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'john@example.com',
          password: 'password123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
          expect(res.body.message).toContain('name should not be empty');
        });
    });

    it('should return 400 when email is invalid', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'invalid-email',
          password: 'password123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
          expect(res.body.message).toContain('email must be an email');
        });
    });

    it('should return 400 when password is too short', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'short',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
          expect(res.body.message).toContain('password must be longer than or equal to 8 characters');
        });
    });

    it('should return 400 when name is empty string', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: '',
          email: 'john@example.com',
          password: 'password123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
          expect(res.body.message).toContain('name should not be empty');
        });
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      // Register a user for login tests
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
        });
    });

    it('should login with valid credentials and return 200 with token', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'john@example.com',
          password: 'password123',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('access_token');
          expect(typeof res.body.access_token).toBe('string');
          expect(res.body).toHaveProperty('user');
          expect(res.body.user).toHaveProperty('id');
          expect(res.body.user.name).toBe('John Doe');
          expect(res.body.user.email).toBe('john@example.com');
          expect(res.body.user).toHaveProperty('role');
          expect(res.body.user.role).toBe('buyer');
          expect(res.body.user).toHaveProperty('createdAt');
          expect(res.body.user).not.toHaveProperty('password');
        });
    });

    it('should return 401 when email does not exist', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'password123',
        })
        .expect(401)
        .expect((res) => {
          expect(res.body.statusCode).toBe(401);
          expect(res.body.message).toContain('Invalid credentials');
        });
    });

    it('should return 401 when password is incorrect', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'john@example.com',
          password: 'wrongpassword',
        })
        .expect(401)
        .expect((res) => {
          expect(res.body.statusCode).toBe(401);
          expect(res.body.message).toContain('Invalid credentials');
        });
    });

    it('should return 400 when email is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          password: 'password123',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });

    it('should return 400 when password is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'john@example.com',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });
  });

  describe('JWT Token Validation', () => {
    it('should generate a valid JWT token that can be decoded', async () => {
      // Register and login
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'john@example.com',
          password: 'password123',
        });

      const token = loginResponse.body.access_token;
      
      // Decode token (without verification for testing purposes)
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64').toString()
      );

      expect(payload).toHaveProperty('sub');
      expect(payload).toHaveProperty('email', 'john@example.com');
      expect(payload).toHaveProperty('role', 'buyer');
      expect(payload).toHaveProperty('iat');
      expect(payload).toHaveProperty('exp');
      
      // Verify expiration is approximately 1 day (86400 seconds)
      const expirationDuration = payload.exp - payload.iat;
      expect(expirationDuration).toBeGreaterThanOrEqual(86395); // Allow 5 second tolerance
      expect(expirationDuration).toBeLessThanOrEqual(86405);
    });

    it('should use HS256 algorithm for JWT tokens', async () => {
      // Register and login
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
        });

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'john@example.com',
          password: 'password123',
        });

      const token = loginResponse.body.access_token;
      
      // Decode header
      const header = JSON.parse(
        Buffer.from(token.split('.')[0], 'base64').toString()
      );

      expect(header.alg).toBe('HS256');
    });
  });
});
