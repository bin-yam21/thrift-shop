import { validate } from 'class-validator';
import { RegisterDto } from './register.dto';
import { UserRole } from '../../users/entities/user.entity';

describe('RegisterDto', () => {
  describe('role field validation', () => {
    it('should accept valid role values', async () => {
      const dto = new RegisterDto();
      dto.name = 'John Doe';
      dto.email = 'john@example.com';
      dto.password = 'password123';
      dto.role = UserRole.SELLER;

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should accept admin role', async () => {
      const dto = new RegisterDto();
      dto.name = 'Admin User';
      dto.email = 'admin@example.com';
      dto.password = 'password123';
      dto.role = UserRole.ADMIN;

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should accept buyer role', async () => {
      const dto = new RegisterDto();
      dto.name = 'Buyer User';
      dto.email = 'buyer@example.com';
      dto.password = 'password123';
      dto.role = UserRole.BUYER;

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should allow role to be undefined (optional)', async () => {
      const dto = new RegisterDto();
      dto.name = 'John Doe';
      dto.email = 'john@example.com';
      dto.password = 'password123';
      // role is not set

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should reject invalid role values', async () => {
      const dto = new RegisterDto();
      dto.name = 'John Doe';
      dto.email = 'john@example.com';
      dto.password = 'password123';
      dto.role = 'invalid_role' as any;

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('role');
      expect(errors[0].constraints?.isEnum).toBe('Role must be one of: admin, seller, buyer');
    });

    it('should validate other fields when role is provided', async () => {
      const dto = new RegisterDto();
      dto.name = '';
      dto.email = 'invalid-email';
      dto.password = 'short';
      dto.role = UserRole.SELLER;

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      // Should have errors for name, email, and password
      const errorProperties = errors.map(e => e.property);
      expect(errorProperties).toContain('name');
      expect(errorProperties).toContain('email');
      expect(errorProperties).toContain('password');
    });
  });
});
