import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UserRole } from '../users/entities/user.entity';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;

  const mockUsersService = {
    findByEmail: jest.fn(),
    create: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    const registerDto: RegisterDto = {
      name: 'John Doe',
      email: 'john@example.com',
      password: 'password123',
    };

    it('should successfully register a new user', async () => {
      const hashedPassword = 'hashed_password_123';
      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);
      
      const createdUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
        createdAt: new Date(),
        items: [],
      };

      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(createdUser);

      const result = await authService.register(registerDto);

      expect(mockUsersService.findByEmail).toHaveBeenCalledWith(registerDto.email);
      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 10);
      expect(mockUsersService.create).toHaveBeenCalledWith({
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
      });
      expect(result).toEqual({
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        createdAt: createdUser.createdAt,
        items: createdUser.items,
      });
      expect(result).not.toHaveProperty('password');
    });

    it('should hash password with bcrypt using 10 salt rounds', async () => {
      const hashedPassword = '$2b$10$abcdefghijklmnopqrstuvwxyz1234567890ABCDEFGHIJKLMNOP';
      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      
      const createdUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
        createdAt: new Date(),
        items: [],
      };

      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(createdUser);

      await authService.register(registerDto);

      // Verify bcrypt.hash was called with correct parameters
      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 10);
      
      // Verify the hashed password format (bcrypt format)
      expect(hashedPassword).toMatch(/^\$2[aby]\$/);
    });

    it('should throw ConflictException if email already exists', async () => {
      const existingUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Existing User',
        email: registerDto.email,
        password: 'hashed_password',
        createdAt: new Date(),
        items: [],
      };

      mockUsersService.findByEmail.mockResolvedValue(existingUser);

      await expect(authService.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
      await expect(authService.register(registerDto)).rejects.toThrow(
        'Email already registered',
      );
      expect(mockUsersService.create).not.toHaveBeenCalled();
    });

    it('should exclude password from response', async () => {
      const hashedPassword = 'hashed_password_123';
      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);
      
      const createdUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
        createdAt: new Date(),
        items: [],
      };

      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(createdUser);

      const result = await authService.register(registerDto);

      expect(result).not.toHaveProperty('password');
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('email');
      expect(result).toHaveProperty('createdAt');
    });

    it('should pass role to UsersService.create() when role is provided', async () => {
      const registerDtoWithRole: RegisterDto = {
        ...registerDto,
        role: UserRole.SELLER,
      };
      const hashedPassword = 'hashed_password_123';
      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);
      
      const createdUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: registerDtoWithRole.name,
        email: registerDtoWithRole.email,
        password: hashedPassword,
        role: UserRole.SELLER,
        createdAt: new Date(),
        items: [],
      };

      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(createdUser);

      const result = await authService.register(registerDtoWithRole);

      expect(mockUsersService.create).toHaveBeenCalledWith({
        name: registerDtoWithRole.name,
        email: registerDtoWithRole.email,
        password: hashedPassword,
        role: UserRole.SELLER,
      });
      expect(result.role).toBe(UserRole.SELLER);
    });

    it('should not pass role to UsersService.create() when role is not provided (defaults to buyer)', async () => {
      const hashedPassword = 'hashed_password_123';
      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);
      
      const createdUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
        role: UserRole.BUYER, // Default role applied by entity
        createdAt: new Date(),
        items: [],
      };

      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(createdUser);

      const result = await authService.register(registerDto);

      expect(mockUsersService.create).toHaveBeenCalledWith({
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
      });
      expect(result.role).toBe(UserRole.BUYER);
    });
  });

  describe('login', () => {
    const loginDto: LoginDto = {
      email: 'john@example.com',
      password: 'password123',
    };

    const hashedPassword = '$2b$10$abcdefghijklmnopqrstuvwxyz1234567890ABCDEFGHIJKLMNOP';
    const mockUser = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'John Doe',
      email: loginDto.email,
      password: hashedPassword,
      role: UserRole.BUYER,
      createdAt: new Date(),
      items: [],
    };

    it('should successfully login with valid credentials', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.sign.mockReturnValue('mock.jwt.token');

      const result = await authService.login(loginDto);

      expect(mockUsersService.findByEmail).toHaveBeenCalledWith(loginDto.email);
      expect(bcrypt.compare).toHaveBeenCalledWith(loginDto.password, mockUser.password);
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
        role: mockUser.role,
      });
      expect(result).toEqual({
        access_token: 'mock.jwt.token',
        user: {
          id: mockUser.id,
          name: mockUser.name,
          email: mockUser.email,
          role: mockUser.role,
          createdAt: mockUser.createdAt,
          items: mockUser.items,
        },
      });
      expect(result.user).not.toHaveProperty('password');
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      await expect(authService.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(authService.login(loginDto)).rejects.toThrow(
        'Invalid credentials',
      );
      expect(mockJwtService.sign).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException if password is incorrect', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(authService.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(authService.login(loginDto)).rejects.toThrow(
        'Invalid credentials',
      );
      expect(mockJwtService.sign).not.toHaveBeenCalled();
    });

    it('should generate JWT token with user id as sub, email, and role', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.sign.mockReturnValue('mock.jwt.token');

      await authService.login(loginDto);

      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
        role: mockUser.role,
      });
    });

    it('should exclude password from user object in response', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.sign.mockReturnValue('mock.jwt.token');

      const result = await authService.login(loginDto);

      expect(result.user).not.toHaveProperty('password');
      expect(result.user).toHaveProperty('id');
      expect(result.user).toHaveProperty('name');
      expect(result.user).toHaveProperty('email');
      expect(result.user).toHaveProperty('createdAt');
    });

    it('should return access_token and user object', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.sign.mockReturnValue('mock.jwt.token');

      const result = await authService.login(loginDto);

      expect(result).toHaveProperty('access_token');
      expect(result).toHaveProperty('user');
      expect(typeof result.access_token).toBe('string');
      expect(typeof result.user).toBe('object');
    });
  });
});
