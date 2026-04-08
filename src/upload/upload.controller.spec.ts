import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

describe('UploadController', () => {
  let controller: UploadController;
  let uploadService: UploadService;

  beforeEach(async () => {
    const mockUploadService = {
      uploadFile: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadController],
      providers: [
        {
          provide: UploadService,
          useValue: mockUploadService,
        },
      ],
    }).compile();

    controller = module.get<UploadController>(UploadController);
    uploadService = module.get<UploadService>(UploadService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have uploadService injected', () => {
    expect(uploadService).toBeDefined();
  });

  describe('uploadImage', () => {
    it('should upload file and return URL', async () => {
      const mockFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: 'test.jpg',
        encoding: '7bit',
        mimetype: 'image/jpeg',
        size: 1024,
        buffer: Buffer.from('test'),
        stream: null,
        destination: '',
        filename: '',
        path: '',
      };

      const expectedUrl = 'http://localhost:9000/items/test.jpg';
      jest.spyOn(uploadService, 'uploadFile').mockResolvedValue(expectedUrl);

      const result = await controller.uploadImage(mockFile);

      expect(result).toEqual({ url: expectedUrl });
      expect(uploadService.uploadFile).toHaveBeenCalledWith(mockFile);
    });

    it('should throw BadRequestException when no file provided', async () => {
      await expect(controller.uploadImage(null)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
