import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { UserRole } from '../../users/entities/user.entity';
import { ROLES_KEY } from '../decorators/roles.decorator';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('should return true when no roles are required (public endpoint)', () => {
      const mockContext = createMockExecutionContext(null, {
        userId: '123',
        email: 'test@example.com',
        role: UserRole.BUYER,
      });

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      const result = guard.canActivate(mockContext);

      expect(result).toBe(true);
      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(ROLES_KEY, [
        mockContext.getHandler(),
        mockContext.getClass(),
      ]);
    });

    it('should return true when user has the required role', () => {
      const mockContext = createMockExecutionContext(null, {
        userId: '123',
        email: 'seller@example.com',
        role: UserRole.SELLER,
      });

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.SELLER, UserRole.ADMIN]);

      const result = guard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should return true when user has one of multiple required roles', () => {
      const mockContext = createMockExecutionContext(null, {
        userId: '123',
        email: 'admin@example.com',
        role: UserRole.ADMIN,
      });

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.SELLER, UserRole.ADMIN]);

      const result = guard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should throw ForbiddenException when user lacks required role', () => {
      const mockContext = createMockExecutionContext(null, {
        userId: '123',
        email: 'buyer@example.com',
        role: UserRole.BUYER,
      });

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.SELLER, UserRole.ADMIN]);

      expect(() => guard.canActivate(mockContext)).toThrow(ForbiddenException);
      expect(() => guard.canActivate(mockContext)).toThrow(
        'Insufficient permissions',
      );
    });

    it('should throw ForbiddenException when user is not authenticated', () => {
      const mockContext = createMockExecutionContext(null, undefined);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.SELLER]);

      expect(() => guard.canActivate(mockContext)).toThrow(ForbiddenException);
      expect(() => guard.canActivate(mockContext)).toThrow(
        'User not authenticated',
      );
    });

    it('should allow admin role when admin is required', () => {
      const mockContext = createMockExecutionContext(null, {
        userId: '123',
        email: 'admin@example.com',
        role: UserRole.ADMIN,
      });

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);

      const result = guard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should deny seller role when only admin is required', () => {
      const mockContext = createMockExecutionContext(null, {
        userId: '123',
        email: 'seller@example.com',
        role: UserRole.SELLER,
      });

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);

      expect(() => guard.canActivate(mockContext)).toThrow(ForbiddenException);
      expect(() => guard.canActivate(mockContext)).toThrow(
        'Insufficient permissions',
      );
    });

    it('should deny buyer role when seller or admin is required', () => {
      const mockContext = createMockExecutionContext(null, {
        userId: '123',
        email: 'buyer@example.com',
        role: UserRole.BUYER,
      });

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.SELLER, UserRole.ADMIN]);

      expect(() => guard.canActivate(mockContext)).toThrow(ForbiddenException);
      expect(() => guard.canActivate(mockContext)).toThrow(
        'Insufficient permissions',
      );
    });
  });
});

// Helper function to create mock ExecutionContext
function createMockExecutionContext(
  handler: any = null,
  user: any = null,
): ExecutionContext {
  return {
    getHandler: jest.fn().mockReturnValue(handler),
    getClass: jest.fn().mockReturnValue({}),
    switchToHttp: jest.fn().mockReturnValue({
      getRequest: jest.fn().mockReturnValue({
        user,
      }),
    }),
  } as unknown as ExecutionContext;
}
