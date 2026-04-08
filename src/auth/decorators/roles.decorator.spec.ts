import { Reflector } from '@nestjs/core';
import { Roles, ROLES_KEY } from './roles.decorator';
import { UserRole } from '../../users/entities/user.entity';

describe('Roles Decorator', () => {
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
  });

  it('should set metadata with single role', () => {
    class TestController {
      @Roles(UserRole.ADMIN)
      testMethod() {}
    }

    const roles = reflector.get<UserRole[]>(ROLES_KEY, TestController.prototype.testMethod);
    expect(roles).toEqual([UserRole.ADMIN]);
  });

  it('should set metadata with multiple roles', () => {
    class TestController {
      @Roles(UserRole.SELLER, UserRole.ADMIN)
      testMethod() {}
    }

    const roles = reflector.get<UserRole[]>(ROLES_KEY, TestController.prototype.testMethod);
    expect(roles).toEqual([UserRole.SELLER, UserRole.ADMIN]);
  });

  it('should set metadata with all three roles', () => {
    class TestController {
      @Roles(UserRole.ADMIN, UserRole.SELLER, UserRole.BUYER)
      testMethod() {}
    }

    const roles = reflector.get<UserRole[]>(ROLES_KEY, TestController.prototype.testMethod);
    expect(roles).toEqual([UserRole.ADMIN, UserRole.SELLER, UserRole.BUYER]);
  });

  it('should use correct metadata key', () => {
    expect(ROLES_KEY).toBe('roles');
  });
});
