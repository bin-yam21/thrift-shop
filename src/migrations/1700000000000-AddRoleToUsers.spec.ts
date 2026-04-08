import { AddRoleToUsers1700000000000 } from './1700000000000-AddRoleToUsers';
import { QueryRunner, TableColumn } from 'typeorm';

describe('AddRoleToUsers Migration', () => {
  let migration: AddRoleToUsers1700000000000;
  let queryRunner: jest.Mocked<QueryRunner>;

  beforeEach(() => {
    migration = new AddRoleToUsers1700000000000();
    queryRunner = {
      addColumn: jest.fn(),
      dropColumn: jest.fn(),
    } as any;
  });

  describe('up', () => {
    it('should add role column to users table with correct configuration', async () => {
      await migration.up(queryRunner);

      expect(queryRunner.addColumn).toHaveBeenCalledTimes(1);
      expect(queryRunner.addColumn).toHaveBeenCalledWith(
        'users',
        expect.any(TableColumn),
      );

      const columnArg = (queryRunner.addColumn as jest.Mock).mock
        .calls[0][1] as TableColumn;
      expect(columnArg.name).toBe('role');
      expect(columnArg.type).toBe('enum');
      expect(columnArg.enum).toEqual(['admin', 'seller', 'buyer']);
      expect(columnArg.default).toBe("'buyer'");
    });
  });

  describe('down', () => {
    it('should drop role column from users table', async () => {
      await migration.down(queryRunner);

      expect(queryRunner.dropColumn).toHaveBeenCalledTimes(1);
      expect(queryRunner.dropColumn).toHaveBeenCalledWith('users', 'role');
    });
  });
});
