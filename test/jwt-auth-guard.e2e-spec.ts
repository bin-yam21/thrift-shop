import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, Controller, Get, UseGuards } from '@nestjs/common';
import request from 'supertest';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../src/auth/auth.module';
import { UsersModule } from '../src/users/users.module';
import { User } from '../src/users/entities/user.entity';
import { Item } from '../src/items/entities/item.entity';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';

// Test controller to verify guard behavior
@Controller('test-protected')
class TestProtectedController {
  @Get()
  @UseGuards(JwtAuthGuard)
  getProtectedResource() {
    return { message: 'Access granted' };
  }
}

describe('JwtAuthGuard (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let validToken: string;
  let userId: string;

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
        controllers: [TestProtectedController],
      }).compile();

      app = moduleFixture.createNestApplication();
      
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      );
      
      await app.init();
      
      dataSource = app.get(DataSource);
      jwtService = app.get(JwtService);

      // Register a user and get a valid token
      const registerResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Test User',
          email: 'test@example.com',
          password: 'password123',
        });

      userId = registerResponse.body.id;

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password123',
        });

      validToken = loginResponse.body.access_token;
    } catch (error) {
      console.error('Failed to initialize test application:', error.message);
      console.error('Make sure the test database exists. Run: node scripts/setup-test-db.js');
      throw error;
    }
  }, 30000);

  afterEach(async () => {
    try {
      if (dataSource && dataSource.isInitialized) {
        await dataSource.query('DELETE FROM items');
        await dataSource.query('DELETE FROM users');
      }
    } catch (error) {
      console.error('Error clearing database:', error.message);
    }
    
    if (app) {
      await app.close();
    }
  });

  describe('Protected Route Access', () => {
    it('should return 401 when Authorization header is missing', () => {
      return request(app.getHttpServer())
        .get('/test-protected')
        .expect(401)
        .expect((res) => {
          expect(res.body.statusCode).toBe(401);
          expect(res.body.message).toBe('Unauthorized');
        });
    });

    it('should return 401 when token has invalid signature', () => {
      const invalidToken = validToken.slice(0, -5) + 'xxxxx';
      
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', `Bearer ${invalidToken}`)
        .expect(401)
        .expect((res) => {
          expect(res.body.statusCode).toBe(401);
          expect(res.body.message).toBe('Unauthorized');
        });
    });

    it('should return 401 when token is expired', () => {
      // Create an expired token
      const expiredToken = jwtService.sign(
        { sub: userId, email: 'test@example.com' },
        { expiresIn: '-1s' } // Already expired
      );
      
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401)
        .expect((res) => {
          expect(res.body.statusCode).toBe(401);
          expect(res.body.message).toBe('Unauthorized');
        });
    });

    it('should return 200 and allow access with valid token', () => {
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', `Bearer ${validToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.message).toBe('Access granted');
        });
    });

    it('should extract token from Authorization header with Bearer scheme', () => {
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', `Bearer ${validToken}`)
        .expect(200);
    });

    it('should return 401 when user no longer exists in database', async () => {
      // Delete the user from database
      await dataSource.query('DELETE FROM users WHERE id = $1', [userId]);
      
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', `Bearer ${validToken}`)
        .expect(401)
        .expect((res) => {
          expect(res.body.statusCode).toBe(401);
          expect(res.body.message).toBe('Unauthorized');
        });
    });
  });

  describe('Token Format Validation', () => {
    it('should return 401 when Authorization header does not use Bearer scheme', () => {
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', validToken) // Missing "Bearer " prefix
        .expect(401);
    });

    it('should return 401 when token is malformed', () => {
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', 'Bearer invalid-token-format')
        .expect(401);
    });

    it('should return 401 when Authorization header is empty', () => {
      return request(app.getHttpServer())
        .get('/test-protected')
        .set('Authorization', '')
        .expect(401);
    });
  });
});
