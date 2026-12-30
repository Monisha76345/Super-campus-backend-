import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { Readable } from "stream";
import { BufferedFile } from "src/common/s3-client/file.model";
import { S3ClientService } from "src/common/s3-client/s3-client.service";
import { getAuditContext } from "src/core/audit/audit-context";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { DocumentListQueryDto } from "src/modules/document/dto/request/document-list-query.req.dto";
import { DocumentRefType } from "src/modules/document/entity/enums/document-ref-type.enum";
import { DocumentStatus } from "src/modules/document/entity/enums/document-status.enum";
import { DocumentType } from "src/modules/document/entity/enums/document-type.enum";
import { DocumentService } from "src/modules/document/service/document.service";
import {
  DEFAULT_DOCUMENT_REF_ID,
  DEFAULT_DOCUMENT_REF_TYPE,
  DOCUMENT_DEFAULT_FILENAME,
  DOCUMENT_DOWNLOAD_FLAG_VALUES,
  DOCUMENT_GENERIC_MIME_TYPE,
  DOCUMENT_IMAGE_MIME_PREFIX,
  DOCUMENT_MIME_TYPE_MAX_LENGTH,
  DOCUMENT_NAME_MAX_LENGTH,
  DOCUMENT_NAME_PREFIX_LENGTH,
  DOCUMENT_SAFE_NAME_MAX_LENGTH,
  DOCUMENT_UNSAFE_NAME_CHARACTERS,
  DOCUMENT_UPLOADER_MESSAGES,
  VIDEO_FILE_EXTENSION,
  VIDEO_MIME_TYPE,
  VIDEO_PREVIEW_TYPE,
} from "../constants/document-uploader.constants";
import {
  ByteArrayBody,
  DeletedDocument,
  DocumentPreview,
  DocumentTargetFields,
  DocumentUploadMeta,
  UploadedDocument,
} from "../types/document-uploader.types";
import { DocumentMetaResDto } from "src/modules/document/dto/response/document-meta.res.dto";
import { PaginatedResult } from "src/core/common/types/pagination.types";

@Injectable()
export class DocumentUploaderService {
  private readonly logger = new Logger(DocumentUploaderService.name);

  constructor(
    private readonly storage: S3ClientService,
    private readonly documents: DocumentService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async uploadFromRequest(
    file: BufferedFile | undefined,
    bodyFields: DocumentTargetFields,
    queryFields: DocumentTargetFields,
  ): Promise<UploadedDocument> {
    const audit = getAuditContext();
    try {
      this.logger.debug(
        `User ${audit.userId ?? "anonymous"} is uploading a document body=${JSON.stringify(bodyFields)} query=${JSON.stringify(queryFields)} fileName=${file?.originalname ?? "none"}`,
      );
      const entityType = bodyFields.entityType || queryFields.entityType;
      const entityId = bodyFields.entityId || queryFields.entityId;
      const refType = bodyFields.refType || queryFields.refType;
      const refId = bodyFields.refId || queryFields.refId;
      if (!file) {
        throw new HttpException(DOCUMENT_UPLOADER_MESSAGES.FILE_REQUIRED, HttpStatus.BAD_REQUEST);
      }
      if (!entityType || !entityId) {
        throw new HttpException(DOCUMENT_UPLOADER_MESSAGES.ENTITY_REQUIRED, HttpStatus.BAD_REQUEST);
      }
      return await this.uploadFile(this.tenantContext.getTenantId(), file, {
        entityType,
        entityId,
        refType: refType || DEFAULT_DOCUMENT_REF_TYPE,
        refId: refId || DEFAULT_DOCUMENT_REF_ID,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentUploaderService.uploadFromRequest userId=${audit.userId ?? "anonymous"}`,
        "Could not upload the document",
      );
    }
  }

  async uploadFile(namespace: string, file: BufferedFile, meta: DocumentUploadMeta): Promise<UploadedDocument> {
    const audit = getAuditContext();
    try {
      this.logger.debug(
        `User ${audit.userId ?? "anonymous"} is storing a file namespace=${namespace} meta=${JSON.stringify(meta)} fileName=${file.originalname}`,
      );
      const actorId = audit.userId ?? null;
      const savedMeta = await this.documents.createMeta(namespace, {
        entityType: meta.entityType,
        entityId: meta.entityId,
        refType: meta.refType,
        refId: meta.refId,
        actorId,
      });
      const key = savedMeta.id;

      try {
        await this.storage.uploadBuffer(key, file.buffer, {
          "Content-Type": file.mimetype,
          "x-amz-meta-filename": (file.originalname ?? "").replace(DOCUMENT_UNSAFE_NAME_CHARACTERS, ""),
          "x-amz-meta-mimetype": file.mimetype,
          "x-amz-meta-entityid": meta.entityId,
          "x-amz-meta-entitytype": meta.entityType,
          "x-amz-meta-refid": meta.refId,
          "x-amz-meta-reftype": meta.refType,
          "x-amz-meta-id": key,
        });

        const refType = this.toRefType(meta.refType);
        const documentId = await this.documents.createDocument(namespace, {
          name: this.uniqueName(file.originalname, key),
          refId: meta.refId,
          refType,
          type: file.mimetype.startsWith(DOCUMENT_IMAGE_MIME_PREFIX) ? DocumentType.IMAGE : DocumentType.FILE,
          mimeType: file.mimetype.slice(0, DOCUMENT_MIME_TYPE_MAX_LENGTH),
          location: key,
          contentId: meta.entityId,
          url: key,
          status: DocumentStatus.ACTIVE,
          actorId,
        });

        return {
          key,
          fileName: file.originalname,
          url: key,
          documentId,
        };
      } catch (err) {
        this.logger.error(`Upload failed for ${key}: ${(err as Error).message}`, (err as Error).stack);
        await this.documents.softDeleteMeta(namespace, key, actorId);
        throw err;
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentUploaderService.uploadFile namespace=${namespace} entityType=${meta.entityType} entityId=${meta.entityId}`,
        "Could not upload the document",
      );
    }
  }

  async getDocuments(query: DocumentListQueryDto): Promise<PaginatedResult<DocumentMetaResDto>> {
    try {
      this.logger.debug(`User ${getAuditContext().userId ?? "anonymous"} is listing documents query=${JSON.stringify(redactSecrets(query))}`);
      if (!query.entityType || !query.entityId) {
        throw new HttpException(DOCUMENT_UPLOADER_MESSAGES.ENTITY_REQUIRED, HttpStatus.BAD_REQUEST);
      }
      const namespace = this.tenantContext.getTenantId();
      return await this.documents.listMeta(
        namespace,
        { entityType: query.entityType, entityId: query.entityId, refType: query.refType, refId: query.refId },
        query,
      );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentUploaderService.getDocuments entityType=${query.entityType} entityId=${query.entityId}`,
        "Could not load the documents",
      );
    }
  }

  async deleteDocument(key: string): Promise<DeletedDocument> {
    const audit = getAuditContext();
    try {
      this.logger.debug(`User ${audit.userId ?? "anonymous"} is deleting document key=${key}`);
      const namespace = this.tenantContext.getTenantId();
      const doc = await this.documents.findMetaById(namespace, key);
      if (!doc) {
        throw new HttpException(DOCUMENT_UPLOADER_MESSAGES.DOCUMENT_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      await this.storage.delete(key);
      await this.documents.softDeleteByKey(namespace, key, audit.userId ?? null);
      return { message: DOCUMENT_UPLOADER_MESSAGES.DELETED };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentUploaderService.deleteDocument key=${key} userId=${audit.userId ?? "anonymous"}`,
        "Could not delete the document",
      );
    }
  }

  async getPreview(
    key: string | undefined,
    type?: string,
    ext?: string,
    download?: string,
    range?: string,
  ): Promise<DocumentPreview> {
    try {
      this.logger.debug(
        `Loading document preview key=${key ?? "none"} type=${type ?? "none"} ext=${ext ?? "none"} download=${download ?? "none"}`,
      );
      if (!key) {
        throw new HttpException(DOCUMENT_UPLOADER_MESSAGES.KEY_REQUIRED, HttpStatus.BAD_REQUEST);
      }
      const asAttachment = Boolean(download && DOCUMENT_DOWNLOAD_FLAG_VALUES.includes(download.toLowerCase()));
      return await this.loadPreview(key, type, ext, asAttachment, range);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentUploaderService.getPreview key=${key}`, "Could not load the document preview");
    }
  }

  private async loadPreview(
    key: string,
    type?: string,
    ext?: string,
    asAttachment = false,
    range?: string,
  ): Promise<DocumentPreview> {
    try {
      this.logger.debug(`Reading stored file for preview key=${key}`);
      const metaData = await this.storage.getMetaData(key);
      const data = await this.storage.downloadFile(key, range);
      let mime = metaData.mimetype || DOCUMENT_GENERIC_MIME_TYPE;
      if (type === VIDEO_PREVIEW_TYPE || ext === VIDEO_FILE_EXTENSION || key.endsWith(VIDEO_FILE_EXTENSION)) {
        mime = VIDEO_MIME_TYPE;
      }
      const headers: Record<string, string> = {
        "Content-Type": mime,
        "Content-Disposition": `${asAttachment ? "attachment" : "inline"}; filename="${metaData.filename || DOCUMENT_DEFAULT_FILENAME}"`,
        "Accept-Ranges": "bytes",
      };
      if (data.ContentLength != null) {
        headers["Content-Length"] = String(data.ContentLength);
      }
      if (data.ContentRange) {
        headers["Content-Range"] = String(data.ContentRange);
      }
      const statusCode = data.ContentRange ? HttpStatus.PARTIAL_CONTENT : HttpStatus.OK;
      if (data.Body instanceof Readable) {
        return { statusCode, headers, body: data.Body };
      }
      if (data.Body && typeof (data.Body as Partial<ByteArrayBody>).transformToByteArray === "function") {
        const bytes = await (data.Body as ByteArrayBody).transformToByteArray();
        return { statusCode, headers, body: Buffer.from(bytes) };
      }
      throw new HttpException(DOCUMENT_UPLOADER_MESSAGES.DOCUMENT_BODY_EMPTY, HttpStatus.NOT_FOUND);
    } catch (error) {
      rethrowServiceError(
        this.toPreviewError(error, key),
        this.logger,
        `DocumentUploaderService.loadPreview key=${key}`,
        "Could not load the document preview",
      );
    }
  }

  /** Storage failures while previewing surface to the client as a missing document, not a server error. */
  private toPreviewError(error: unknown, key: string): unknown {
    if (error instanceof HttpException && error.getStatus() !== HttpStatus.INTERNAL_SERVER_ERROR) {
      return error;
    }
    const message = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Preview unavailable for key=${key}: ${message}`);
    return new HttpException(DOCUMENT_UPLOADER_MESSAGES.DOCUMENT_NOT_FOUND, HttpStatus.NOT_FOUND);
  }

  private toRefType(value: string): DocumentRefType {
    const match = Object.values(DocumentRefType).find((item) => item === value);
    return match ?? DocumentRefType.OTHER;
  }

  private uniqueName(originalName: string, key: string): string {
    const safe = (originalName || DOCUMENT_DEFAULT_FILENAME)
      .replace(DOCUMENT_UNSAFE_NAME_CHARACTERS, "")
      .slice(0, DOCUMENT_SAFE_NAME_MAX_LENGTH);
    return `${key.slice(0, DOCUMENT_NAME_PREFIX_LENGTH)}-${safe}`.slice(0, DOCUMENT_NAME_MAX_LENGTH);
  }
}
