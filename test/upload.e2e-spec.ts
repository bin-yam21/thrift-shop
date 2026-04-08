import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';

describe('Upload (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let authToken: string;
  let userId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();

    dataSource = moduleFixture.get<DataSource>(DataSource);

    // Register and login a test user
    const registerResponse = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'uploader@test.com',
        password: 'Password123!',
        name: 'Test Uploader',
      });

    userId = registerResponse.body.id;

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'uploader@test.com',
        password: 'Password123!',
      });

    authToken = loginResponse.body.access_token;
  });

  afterAll(async () => {
    // Clean up test user
    if (dataSource && userId) {
      await dataSource.query('DELETE FROM users WHERE id = $1', [userId]);
    }
    await app.close();
  });

  describe('POST /upload', () => {
    it('should upload an image and return URL', async () => {
      // Create a test image buffer
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );

      const response = await request(app.getHttpServer())
        .post('/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', testImageBuffer, {
          filename: 'test-image.png',
          contentType: 'image/png',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('url');
      expect(response.body.url).toMatch(/^http:\/\/localhost:9000\/items\/.+\.png$/);
      expect(response.body.url).toContain('items/');
    });

    it('should return 401 when not authenticated', async () => {
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );

      await request(app.getHttpServer())
        .post('/upload')
        .attach('file', testImageBuffer, {
          filename: 'test-image.png',
          contentType: 'image/png',
        })
        .expect(401);
    });

    it('should return 400 when no file is provided', async () => {
      await request(app.getHttpServer())
        .post('/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(400);
    });

    it('should return 400 when file type is invalid', async () => {
      const testTextBuffer = Buffer.from('This is a text file');

      await request(app.getHttpServer())
        .post('/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', testTextBuffer, {
          filename: 'test.txt',
          contentType: 'text/plain',
        })
        .expect(400);
    });

    it('should return 400 when file size exceeds limit', async () => {
      // Create a buffer larger than 5MB
      const largeBuffer = Buffer.alloc(6 * 1024 * 1024);

      await request(app.getHttpServer())
        .post('/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', largeBuffer, {
          filename: 'large-image.png',
          contentType: 'image/png',
        })
        .expect(400);
    });

    it('should accept different image formats', async () => {
      const testImageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );

      // Test JPEG
      const jpegResponse = await request(app.getHttpServer())
        .post('/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', testImageBuffer, {
          filename: 'test.jpg',
          contentType: 'image/jpeg',
        })
        .expect(201);

      expect(jpegResponse.body.url).toMatch(/\.jpg$/);

      // Test WebP
      const webpResponse = await request(app.getHttpServer())
        .post('/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', testImageBuffer, {
          filename: 'test.webp',
          contentType: 'image/webp',
        })
        .expect(201);

      expect(webpResponse.body.url).toMatch(/\.webp$/);
    });
  });
});
