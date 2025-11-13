import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';
import { Readable } from 'stream';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: AWS.S3;
  private readonly bucket: string;

  constructor(private readonly configService: ConfigService) {
    this.bucket = this.configService.get<string>('aws.s3Bucket');
    const region = this.configService.get<string>('aws.region');
    const accessKeyId = this.configService.get<string>('aws.accessKeyId');
    const secretAccessKey = this.configService.get<string>('aws.secretAccessKey');

    AWS.config.update({
      region,
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    } as any);

    this.s3 = new AWS.S3({ signatureVersion: 'v4' });
  }

  async uploadBuffer(params: {
    buffer: Buffer;
    key: string;
    contentType: string;
    acl?: 'private' | 'public-read';
    cacheControl?: string;
  }): Promise<{ key: string; url: string }> {
    const { buffer, key, contentType, acl = 'private', cacheControl } = params;

    const result = await this.s3
      .upload({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        ACL: acl,
        CacheControl: cacheControl,
      })
      .promise();

    return { key, url: result.Location };
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const result = await this.s3
      .getObject({ Bucket: this.bucket, Key: key })
      .promise();
    const body = result.Body as Buffer | undefined;
    if (!body) throw new Error('Empty S3 object body');
    return Buffer.isBuffer(body) ? body : Buffer.from(body as any);
  }

  getObjectStream(key: string): Readable {
    return this.s3.getObject({ Bucket: this.bucket, Key: key }).createReadStream();
  }

  getSignedUrl(key: string, expiresSeconds: number = 300): string {
    return this.s3.getSignedUrl('getObject', {
      Bucket: this.bucket,
      Key: key,
      Expires: expiresSeconds,
    });
  }
}

