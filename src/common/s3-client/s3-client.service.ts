import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { HttpException, HttpStatus, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as fs from "fs";
import * as path from "path";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  STORAGE_DEFAULT_BUCKET,
  STORAGE_DEFAULT_ENDPOINT,
  STORAGE_DEFAULT_FILENAME,
  STORAGE_DEFAULT_PORT,
  STORAGE_DEFAULT_UPLOAD_MIME_TYPE,
  STORAGE_GENERIC_MIME_TYPE,
  STORAGE_LOCAL_FALLBACK_DIR,
  STORAGE_METADATA_KEYS,
  STORAGE_REGION,
} from "./constants/s3-client.constants";
import { localFilePath, localMetaPath } from "./helpers/local-storage-path.helper";
import { StoredFileMetadata } from "./types/s3-client.types";

@Injectable()
export class S3ClientService implements OnModuleInit {
  private readonly logger = new Logger(S3ClientService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly localFallbackDir: string;
  private isS3Available = false;

  constructor(config: ConfigService) {
    const endpointHost = config.get<string>("storage.endpoint") ?? STORAGE_DEFAULT_ENDPOINT;
    const port = config.get<number>("storage.port") ?? STORAGE_DEFAULT_PORT;
    const useSSL = config.get<boolean>("storage.useSSL") === true;
    this.bucket = config.get<string>("storage.bucket") ?? STORAGE_DEFAULT_BUCKET;
    this.localFallbackDir = path.resolve(process.cwd(), STORAGE_LOCAL_FALLBACK_DIR);
    if (!fs.existsSync(this.localFallbackDir)) {
      fs.mkdirSync(this.localFallbackDir, { recursive: true });
    }

    this.client = new S3Client({
      endpoint: `${useSSL ? "https" : "http"}://${endpointHost}:${port}`,
      region: STORAGE_REGION,
      credentials: {
        accessKeyId: config.get<string>("storage.accessKey") ?? "",
        secretAccessKey: config.get<string>("storage.secretKey") ?? "",
      },
      forcePathStyle: true,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      this.logger.debug(`Checking MinIO bucket ${this.bucket}`);
      try {
        await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
        this.isS3Available = true;
        this.logger.log(`Connected to MinIO bucket: ${this.bucket}`);
      } catch (headError) {
        this.logger.debug(`MinIO bucket ${this.bucket} is not reachable (${this.errorMessage(headError)}); trying to create it`);
        try {
          await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
          this.isS3Available = true;
          this.logger.log(`Created MinIO bucket ${this.bucket}`);
        } catch (err) {
          this.isS3Available = false;
          this.logger.warn(`MinIO unavailable (${this.errorMessage(err)}). Local filesystem storage fallback active at ${this.localFallbackDir}`);
        }
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, `S3ClientService.onModuleInit bucket=${this.bucket}`, "Could not start file storage");
    }
  }

  async uploadBuffer(key: string, body: Buffer, metadata: Record<string, string>): Promise<void> {
    try {
      this.logger.debug(`Uploading file key=${key} bytes=${body.length}`);
      if (this.isS3Available) {
        try {
          await this.client.send(
            new PutObjectCommand({
              Bucket: this.bucket,
              Key: key,
              Body: body,
              ContentType: metadata[STORAGE_METADATA_KEYS.CONTENT_TYPE],
              Metadata: metadata,
            }),
          );
          return;
        } catch (err) {
          this.logger.warn(`MinIO upload failed (${this.errorMessage(err)}), writing to local fallback`);
          this.isS3Available = false;
        }
      }

      await fs.promises.writeFile(localFilePath(this.localFallbackDir, key), body);
      await fs.promises.writeFile(
        localMetaPath(this.localFallbackDir, key),
        JSON.stringify({
          mimetype:
            metadata[STORAGE_METADATA_KEYS.CONTENT_TYPE] ||
            metadata[STORAGE_METADATA_KEYS.MIME_TYPE] ||
            STORAGE_DEFAULT_UPLOAD_MIME_TYPE,
          filename: metadata[STORAGE_METADATA_KEYS.FILENAME] || STORAGE_DEFAULT_FILENAME,
          metadata,
        }),
      );
    } catch (error) {
      rethrowServiceError(error, this.logger, `S3ClientService.uploadBuffer key=${key}`, "Could not upload the file");
    }
  }

  async downloadFile(key: string, range?: string): Promise<any> {
    try {
      this.logger.debug(`Downloading file key=${key}${range ? ` range=${range}` : ""}`);
      if (this.isS3Available) {
        try {
          return await this.client.send(
            new GetObjectCommand({
              Bucket: this.bucket,
              Key: key,
              ...(range ? { Range: range } : {}),
            }),
          );
        } catch (err) {
          this.logger.warn(`MinIO download failed for key=${key} (${this.errorMessage(err)}), reading local fallback`);
        }
      }

      const filePath = localFilePath(this.localFallbackDir, key);
      if (fs.existsSync(filePath)) {
        const totalSize = fs.statSync(filePath).size;
        if (range && totalSize > 0) {
          const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
          if (match) {
            const start = match[1] ? Number.parseInt(match[1], 10) : 0;
            const rawEnd = match[2] ? Number.parseInt(match[2], 10) : totalSize - 1;
            const end = Math.min(rawEnd, totalSize - 1);
            if (!Number.isNaN(start) && !Number.isNaN(end) && start >= 0 && start <= end && start < totalSize) {
              return {
                Body: fs.createReadStream(filePath, { start, end }),
                ContentLength: end - start + 1,
                ContentRange: `bytes ${start}-${end}/${totalSize}`,
              };
            }
          }
        }
        return {
          Body: fs.createReadStream(filePath),
          ContentLength: totalSize,
        };
      }
      throw new HttpException("Document not found", HttpStatus.NOT_FOUND);
    } catch (error) {
      rethrowServiceError(error, this.logger, `S3ClientService.downloadFile key=${key}`, "Could not download the file");
    }
  }

  async getMetaData(key: string): Promise<StoredFileMetadata> {
    try {
      this.logger.debug(`Reading file metadata key=${key}`);
      if (this.isS3Available) {
        try {
          const head = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
          return {
            mimetype: head.ContentType || head.Metadata?.[STORAGE_METADATA_KEYS.MIME_TYPE] || STORAGE_GENERIC_MIME_TYPE,
            filename: head.Metadata?.[STORAGE_METADATA_KEYS.FILENAME] || STORAGE_DEFAULT_FILENAME,
          };
        } catch (err) {
          this.logger.warn(`MinIO metadata lookup failed for key=${key} (${this.errorMessage(err)}), reading local fallback`);
        }
      }

      const metaPath = localMetaPath(this.localFallbackDir, key);
      if (fs.existsSync(metaPath)) {
        const data = JSON.parse(await fs.promises.readFile(metaPath, "utf-8"));
        return {
          mimetype: data.mimetype || STORAGE_GENERIC_MIME_TYPE,
          filename: data.filename || STORAGE_DEFAULT_FILENAME,
        };
      }
      return {
        mimetype: STORAGE_DEFAULT_UPLOAD_MIME_TYPE,
        filename: STORAGE_DEFAULT_FILENAME,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `S3ClientService.getMetaData key=${key}`, "Could not read the file details");
    }
  }

  async delete(key: string): Promise<void> {
    try {
      this.logger.debug(`Deleting file key=${key}`);
      if (this.isS3Available) {
        try {
          await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
        } catch (err) {
          this.logger.warn(`MinIO delete failed for key=${key} (${this.errorMessage(err)}), continuing with local cleanup`);
        }
      }
      const filePath = localFilePath(this.localFallbackDir, key);
      const metaPath = localMetaPath(this.localFallbackDir, key);
      if (fs.existsSync(filePath)) await this.removeLocalFile(filePath);
      if (fs.existsSync(metaPath)) await this.removeLocalFile(metaPath);
    } catch (error) {
      rethrowServiceError(error, this.logger, `S3ClientService.delete key=${key}`, "Could not delete the file");
    }
  }

  private async removeLocalFile(filePath: string): Promise<void> {
    try {
      this.logger.debug(`Removing local fallback file ${filePath}`);
      await fs.promises.unlink(filePath);
    } catch (error) {
      this.logger.warn(`Could not remove local fallback file ${filePath} (${this.errorMessage(error)}); leaving it in place`);
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
