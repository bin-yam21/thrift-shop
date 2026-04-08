import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { User } from '../src/users/entities/user.entity';
import { Item } from '../src/items/entities/item.entity';

describe('Database Schema (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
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
        ],
      }).compile();

      app = moduleFixture.createNestApplication();
      await app.init();

      dataSource = app.get(DataSource);
    } catch (error) {
      console.error('Failed to initialize test application:', error.message);
      console.error('Make sure the test database exists. Run: node scripts/setup-test-db.js');
      throw error;
    }
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('User Entity Registration', () => {
    it('should have users table in database', async () => {
      const queryRunner = dataSource.createQueryRunner();
      await queryRunner.connect();

      const table = await queryRunner.getTable('users');
      expect(table).toBeDefined();
      expect(table?.name).toBe('users');

      await queryRunner.release();
    });

    it('should have correct columns in users table', async () => {
      const queryRunner = dataSource.createQueryRunner();
      await queryRunner.connect();

      const table = await queryRunner.getTable('users');
      expect(table).toBeDefined();

      const columnNames = table?.columns.map((col) => col.name) || [];
      expect(columnNames).toContain('id');
      expect(columnNames).toContain('name');
      expect(columnNames).toContain('email');
      expect(columnNames).toContain('password');
      expect(columnNames).toContain('role');
      expect(columnNames).toContain('createdAt');

      await queryRunner.release();
    });

    it('should have unique constraint on email column', async () => {
      const queryRunner = dataSource.createQueryRunner();
      await queryRunner.connect();

      const table = await queryRunner.getTable('users');
      expect(table).toBeDefined();

      const emailColumn = table?.columns.find((col) => col.name === 'email');
      expect(emailColumn?.isUnique).toBe(true);

      await queryRunner.release();
    });

    it('should have UUID type for id column', async () => {
      const queryRunner = dataSource.createQueryRunner();
      await queryRunner.connect();

      const table = await queryRunner.getTable('users');
      expect(table).toBeDefined();

      const idColumn = table?.columns.find((col) => col.name === 'id');
      expect(idColumn?.type).toBe('uuid');
      expect(idColumn?.isGenerated).toBe(true);

      await queryRunner.release();
    });

    it('should have role column with enum type and default value', async () => {
      const queryRunner = dataSource.createQueryRunner();
      await queryRunner.connect();

      const table = await queryRunner.getTable('users');
      expect(table).toBeDefined();

      const roleColumn = table?.columns.find((col) => col.name === 'role');
      expect(roleColumn).toBeDefined();
      expect(roleColumn?.type).toBe('enum');
      expect(roleColumn?.default).toBe("'buyer'");

      await queryRunner.release();
    });
  });
});
