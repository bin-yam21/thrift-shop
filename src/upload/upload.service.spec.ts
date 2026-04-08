import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UploadService } from './upload.service';

describe('UploadService', () => {
  let service: UploadService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: string) => {
              const config = {
                MINIO_ENDPOINT: 'localhost',
                MINIO_PORT: '9000',
                MINIO_ACCESS_KEY: 'minioadmin',
                MINIO_SECRET_KEY: 'minioadmin',
                MINIO_USE_SSL: 'false',
              };
              return config[key] || defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<UploadService>(UploadService);
    configService = module.get<ConfigService>(ConfigService);
    
    // Mock ensureBucketExists to prevent actual MinIO calls during initialization
    jest.spyOn(service as any, 'ensureBucketExists').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should initialize MinIO client with configuration from ConfigService', async () => {
      await service.onModuleInit();

      const client = service.getClient();
      expect(client).toBeDefined();
      expect(configService.get).toHaveBeenCalledWith('MINIO_ENDPOINT', 'localhost');
      expect(configService.get).toHaveBeenCalledWith('MINIO_PORT', '9000');
      expect(configService.get).toHaveBeenCalledWith('MINIO_ACCESS_KEY', 'minioadmin');
      expect(configService.get).toHaveBeenCalledWith('MINIO_SECRET_KEY', 'minioadmin');
      expect(configService.get).toHaveBeenCalledWith('MINIO_USE_SSL', 'false');
    });

    it('should use default values when environment variables are not set', async () => {
      const mockConfigService = {
        get: jest.fn((key: string, defaultValue?: string) => defaultValue),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          UploadService,
          {
            provide: ConfigService,
            useValue: mockConfigService,
          },
        ],
      }).compile();

      const testService = module.get<UploadService>(UploadService);
      jest.spyOn(testService as any, 'ensureBucketExists').mockResolvedValue(undefined);
      
      await testService.onModuleInit();

      const client = testService.getClient();
      expect(client).toBeDefined();
    });
  });

  describe('bucket management', () => {
    beforeEach(async () => {
      // Initialize the service first
      await service.onModuleInit();
    });

    it('should create bucket if it does not exist', async () => {
      const mockBucketExists = jest.fn().mockResolvedValue(false);
      const mockMakeBucket = jest.fn().mockResolvedValue(undefined);
      const mockSetBucketPolicy = jest.fn().mockResolvedValue(undefined);

      const client = service.getClient();
      client.bucketExists = mockBucketExists;
      client.makeBucket = mockMakeBucket;
      client.setBucketPolicy = mockSetBucketPolicy;

      // Restore the original method and call it
      jest.restoreAllMocks();
      await (service as any).ensureBucketExists();

      expect(mockBucketExists).toHaveBeenCalledWith('items');
      expect(mockMakeBucket).toHaveBeenCalledWith('items', '');
      expect(mockSetBucketPolicy).toHaveBeenCalledWith(
        'items',
        expect.stringContaining('"Effect":"Allow"'),
      );
    });

    it('should not create bucket if it already exists', async () => {
      const mockBucketExists = jest.fn().mockResolvedValue(true);
      const mockMakeBucket = jest.fn().mockResolvedValue(undefined);
      const mockSetBucketPolicy = jest.fn().mockResolvedValue(undefined);

      const client = service.getClient();
      client.bucketExists = mockBucketExists;
      client.makeBucket = mockMakeBucket;
      client.setBucketPolicy = mockSetBucketPolicy;

      jest.restoreAllMocks();
      await (service as any).ensureBucketExists();

      expect(mockBucketExists).toHaveBeenCalledWith('items');
      expect(mockMakeBucket).not.toHaveBeenCalled();
      // Policy should still be set even if bucket exists
      expect(mockSetBucketPolicy).toHaveBeenCalledWith(
        'items',
        expect.stringContaining('"Effect":"Allow"'),
      );
    });

    it('should set public read policy when creating bucket', async () => {
      const mockBucketExists = jest.fn().mockResolvedValue(false);
      const mockMakeBucket = jest.fn().mockResolvedValue(undefined);
      const mockSetBucketPolicy = jest.fn().mockResolvedValue(undefined);

      const client = service.getClient();
      client.bucketExists = mockBucketExists;
      client.makeBucket = mockMakeBucket;
      client.setBucketPolicy = mockSetBucketPolicy;

      jest.restoreAllMocks();
      await (service as any).ensureBucketExists();

      expect(mockSetBucketPolicy).toHaveBeenCalledWith(
        'items',
        expect.stringContaining('"Action":["s3:GetObject"]'),
      );
      expect(mockSetBucketPolicy).toHaveBeenCalledWith(
        'items',
        expect.stringContaining('"Resource":["arn:aws:s3:::items/*"]'),
      );
    });

    it('should throw error if bucket creation fails', async () => {
      const mockBucketExists = jest.fn().mockResolvedValue(false);
      const mockMakeBucket = jest.fn().mockRejectedValue(new Error('Bucket creation failed'));

      const client = service.getClient();
      client.bucketExists = mockBucketExists;
      client.makeBucket = mockMakeBucket;

      jest.restoreAllMocks();
      await expect((service as any).ensureBucketExists()).rejects.toThrow('Bucket creation failed');
    });
  });

  describe('uploadFile', () => {
    beforeEach(async () => {
      await service.onModuleInit();
    });

    it('should generate unique filename and upload file to MinIO', async () => {
      const mockFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: 'test-image.jpg',
        encoding: '7bit',
        mimetype: 'image/jpeg',
        buffer: Buffer.from('fake-image-data'),
        size: 1024,
        stream: null,
        destination: '',
        filename: '',
        path: '',
      };

      const mockPutObject = jest.fn().mockResolvedValue(undefined);
      const client = service.getClient();
      client.putObject = mockPutObject;

      const url = await service.uploadFile(mockFile);

      expect(mockPutObject).toHaveBeenCalledWith(
        'items',
        expect.stringMatching(/^\d+-[a-z0-9]+\.jpg$/),
        mockFile.buffer,
        mockFile.size,
        { 'Content-Type': 'image/jpeg' }
      );
      expect(url).toMatch(/^http:\/\/localhost:9000\/items\/\d+-[a-z0-9]+\.jpg$/);
    });

    it('should construct correct public URL with SSL', async () => {
      const mockConfigService = {
        get: jest.fn((key: string, defaultValue?: string) => {
          const config = {
            MINIO_ENDPOINT: 'minio.example.com',
            MINIO_PORT: '443',
            MINIO_ACCESS_KEY: 'minioadmin',
            MINIO_SECRET_KEY: 'minioadmin',
            MINIO_USE_SSL: 'true',
          };
          return config[key] || defaultValue;
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          UploadService,
          {
            provide: ConfigService,
            useValue: mockConfigService,
          },
        ],
      }).compile();

      const testService = module.get<UploadService>(UploadService);
      jest.spyOn(testService as any, 'ensureBucketExists').mockResolvedValue(undefined);
      await testService.onModuleInit();

      const mockFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: 'test.png',
        encoding: '7bit',
        mimetype: 'image/png',
        buffer: Buffer.from('fake-data'),
        size: 512,
        stream: null,
        destination: '',
        filename: '',
        path: '',
      };

      const mockPutObject = jest.fn().mockResolvedValue(undefined);
      const client = testService.getClient();
      client.putObject = mockPutObject;

      const url = await testService.uploadFile(mockFile);

      expect(url).toMatch(/^https:\/\/minio\.example\.com:443\/items\/\d+-[a-z0-9]+\.png$/);
    });

    it('should preserve file extension from original filename', async () => {
      const mockFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: 'photo.webp',
        encoding: '7bit',
        mimetype: 'image/webp',
        buffer: Buffer.from('fake-data'),
        size: 2048,
        stream: null,
        destination: '',
        filename: '',
        path: '',
      };

      const mockPutObject = jest.fn().mockResolvedValue(undefined);
      const client = service.getClient();
      client.putObject = mockPutObject;

      const url = await service.uploadFile(mockFile);

      expect(url).toContain('.webp');
      expect(mockPutObject).toHaveBeenCalledWith(
        'items',
        expect.stringMatching(/\.webp$/),
        expect.any(Buffer),
        expect.any(Number),
        expect.any(Object)
      );
    });

    it('should throw error if upload fails', async () => {
      const mockFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: 'test.jpg',
        encoding: '7bit',
        mimetype: 'image/jpeg',
        buffer: Buffer.from('fake-data'),
        size: 1024,
        stream: null,
        destination: '',
        filename: '',
        path: '',
      };

      const mockPutObject = jest.fn().mockRejectedValue(new Error('Upload failed'));
      const client = service.getClient();
      client.putObject = mockPutObject;

      await expect(service.uploadFile(mockFile)).rejects.toThrow('Upload failed');
    });

    it('should include content-type metadata in upload', async () => {
      const mockFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: 'image.gif',
        encoding: '7bit',
        mimetype: 'image/gif',
        buffer: Buffer.from('fake-gif-data'),
        size: 512,
        stream: null,
        destination: '',
        filename: '',
        path: '',
      };

      const mockPutObject = jest.fn().mockResolvedValue(undefined);
      const client = service.getClient();
      client.putObject = mockPutObject;

      await service.uploadFile(mockFile);

      expect(mockPutObject).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        expect.any(Buffer),
        expect.any(Number),
        { 'Content-Type': 'image/gif' }
      );
    });
  });
});
