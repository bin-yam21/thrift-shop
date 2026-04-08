import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';

@Injectable()
export class UploadService implements OnModuleInit {
  private readonly logger = new Logger(UploadService.name);
  private minioClient: Minio.Client;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const endpoint = this.configService.get<string>('MINIO_ENDPOINT', 'localhost');
    const port = parseInt(this.configService.get<string>('MINIO_PORT', '9000'), 10);
    const accessKey = this.configService.get<string>('MINIO_ACCESS_KEY', 'minioadmin');
    const secretKey = this.configService.get<string>('MINIO_SECRET_KEY', 'minioadmin');
    const useSSL = this.configService.get<string>('MINIO_USE_SSL', 'false') === 'true';

    this.minioClient = new Minio.Client({
      endPoint: endpoint,
      port: port,
      useSSL: useSSL,
      accessKey: accessKey,
      secretKey: secretKey,
    });

    this.logger.log(`MinIO client initialized: ${endpoint}:${port} (SSL: ${useSSL})`);
    
    await this.ensureBucketExists();
  }

  getClient(): Minio.Client {
    return this.minioClient;
  }

  async uploadFile(file: Express.Multer.File): Promise<string> {
    const bucketName = 'items';
    
    // Generate unique filename: timestamp-randomstring-originalname
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 15);
    const fileExtension = file.originalname.split('.').pop();
    const uniqueFilename = `${timestamp}-${randomString}.${fileExtension}`;
    
    try {
      // Upload file to MinIO
      await this.minioClient.putObject(
        bucketName,
        uniqueFilename,
        file.buffer,
        file.size,
        {
          'Content-Type': file.mimetype,
        }
      );
      
      this.logger.log(`File uploaded successfully: ${uniqueFilename}`);
      
      // Construct public URL
      const endpoint = this.configService.get<string>('MINIO_ENDPOINT', 'localhost');
      const port = parseInt(this.configService.get<string>('MINIO_PORT', '9000'), 10);
      const useSSL = this.configService.get<string>('MINIO_USE_SSL', 'false') === 'true';
      const protocol = useSSL ? 'https' : 'http';
      
      const publicUrl = `${protocol}://${endpoint}:${port}/${bucketName}/${uniqueFilename}`;
      
      return publicUrl;
    } catch (error) {
      this.logger.error(`Failed to upload file: ${error.message}`, error.stack);
      throw error;
    }
  }

  private async ensureBucketExists(): Promise<void> {
    const bucketName = 'items';
    
    try {
      const exists = await this.minioClient.bucketExists(bucketName);
      
      if (!exists) {
        this.logger.log(`Bucket "${bucketName}" does not exist. Creating...`);
        await this.minioClient.makeBucket(bucketName, '');
        this.logger.log(`Bucket "${bucketName}" created successfully`);
      } else {
        this.logger.log(`Bucket "${bucketName}" already exists`);
      }
      
      // Always set bucket policy for public read access (even if bucket exists)
      const policy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${bucketName}/*`],
          },
        ],
      };
      
      await this.minioClient.setBucketPolicy(bucketName, JSON.stringify(policy));
      this.logger.log(`Public read policy set for bucket "${bucketName}"`);
    } catch (error) {
      this.logger.error(`Failed to ensure bucket exists: ${error.message}`, error.stack);
      throw error;
    }
  }
}
