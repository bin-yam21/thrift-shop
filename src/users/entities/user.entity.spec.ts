import { User, UserRole } from './user.entity';

describe('User Entity', () => {
  describe('UserRole enum', () => {
    it('should have ADMIN role', () => {
      expect(UserRole.ADMIN).toBe('admin');
    });

    it('should have SELLER role', () => {
      expect(UserRole.SELLER).toBe('seller');
    });

    it('should have BUYER role', () => {
      expect(UserRole.BUYER).toBe('buyer');
    });

    it('should be exported and accessible', () => {
      expect(UserRole).toBeDefined();
      expect(Object.keys(UserRole)).toHaveLength(3);
    });
  });

  describe('User entity', () => {
    it('should create a user instance with role', () => {
      const user = new User();
      user.id = '123';
      user.name = 'Test User';
      user.email = 'test@example.com';
      user.password = 'hashedpassword';
      user.role = UserRole.SELLER;

      expect(user.role).toBe(UserRole.SELLER);
    });

    it('should allow role to be set to any UserRole value', () => {
      const user = new User();
      
      user.role = UserRole.ADMIN;
      expect(user.role).toBe('admin');
      
      user.role = UserRole.SELLER;
      expect(user.role).toBe('seller');
      
      user.role = UserRole.BUYER;
      expect(user.role).toBe('buyer');
    });
  });
});
