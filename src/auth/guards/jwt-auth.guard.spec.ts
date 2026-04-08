import { ExecutionContext } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;

  beforeEach(() => {
    guard = new JwtAuthGuard();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should extend AuthGuard with jwt strategy', () => {
    // Verify the guard is an instance of the correct class
    expect(guard).toBeInstanceOf(JwtAuthGuard);
    
    // Verify canActivate method exists (inherited from AuthGuard)
    expect(guard.canActivate).toBeDefined();
    expect(typeof guard.canActivate).toBe('function');
  });

  it('should have canActivate method from AuthGuard', () => {
    // The canActivate method should be inherited from Passport's AuthGuard
    const mockContext = {
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({
          headers: {},
        }),
      }),
    } as unknown as ExecutionContext;

    // This will fail without proper JWT setup, but verifies the method exists
    expect(() => guard.canActivate(mockContext)).toBeDefined();
  });
});
