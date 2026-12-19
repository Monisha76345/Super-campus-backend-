import { Injectable, Logger } from "@nestjs/common";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DocumentMetaResDto } from "../dto/response/document-meta.res.dto";
import { DocumentMapper } from "../mapper/document.mapper";
import type { DocumentMetaCriteria, NewDocumentInput, NewDocumentMetaInput } from "../types/document.types";
import { DocumentDataService } from "./document-data.service";
import { PaginatedResult } from "src/core/common/types/pagination.types";

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(private readonly data: DocumentDataService) {}

  /** Creates the metadata row whose generated id is the storage key. */
  async createMeta(namespace: string, input: NewDocumentMetaInput): Promise<DocumentMetaResDto> {
    try {
      this.logger.debug(
        `User ${input.actorId ?? "anonymous"} is creating document metadata for ${input.entityType}/${input.entityId} in namespace ${namespace}`,
      );
      const saved = await this.data.saveMeta(namespace, DocumentMapper.toMetaEntity(input));
      return DocumentMapper.toMetaResponse(saved);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentService.createMeta entityType=${input.entityType} entityId=${input.entityId} namespace=${namespace}`,
        "Could not save the document details",
      );
    }
  }

  /** Returns the id of the new document row. */
  async createDocument(namespace: string, input: NewDocumentInput): Promise<number> {
    try {
      this.logger.debug(
        `User ${input.actorId ?? "anonymous"} is creating document ${input.name} refType=${input.refType} refId=${input.refId} in namespace ${namespace}`,
      );
      const saved = await this.data.saveDocument(namespace, DocumentMapper.toDocumentEntity(input));
      return saved.id;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentService.createDocument refId=${input.refId} namespace=${namespace}`,
        "Could not save the document",
      );
    }
  }

  async listMeta(
    namespace: string,
    criteria: DocumentMetaCriteria,
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<DocumentMetaResDto>> {
    try {
      this.logger.debug(
        `Listing documents for ${criteria.entityType}/${criteria.entityId} page=${query.page} limit=${query.limit} in namespace ${namespace}`,
      );
      const [rows, total] = await this.data.findMetaPage(namespace, criteria, toPageWindow(query));
      return paginated(rows.map(DocumentMapper.toMetaResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentService.listMeta entityType=${criteria.entityType} entityId=${criteria.entityId} namespace=${namespace}`,
        "Could not load the documents",
      );
    }
  }

  async findMetaById(namespace: string, id: string): Promise<DocumentMetaResDto | null> {
    try {
      this.logger.debug(`Loading document metadata ${id} in namespace ${namespace}`);
      const row = await this.data.findMetaById(namespace, id);
      return row ? DocumentMapper.toMetaResponse(row) : null;
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentService.findMetaById metaId=${id} namespace=${namespace}`, "Could not load the document");
    }
  }

  /** Soft-deletes one metadata row, e.g. when the file upload that followed it failed. */
  async softDeleteMeta(namespace: string, id: string, actorId: string | null): Promise<void> {
    try {
      this.logger.debug(`User ${actorId ?? "anonymous"} is removing document metadata ${id} in namespace ${namespace}`);
      await this.data.softDeleteMeta(namespace, id, actorId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentService.softDeleteMeta metaId=${id} namespace=${namespace}`, "Could not remove the document");
    }
  }

  /** Soft-deletes the metadata row and the document rows stored under `key`, stamping `actorId` when known. */
  async softDeleteByKey(namespace: string, key: string, actorId: string | null): Promise<void> {
    try {
      this.logger.debug(`User ${actorId ?? "anonymous"} is removing document key=${key} in namespace ${namespace}`);
      await this.data.softDeleteMeta(namespace, key, actorId);
      await this.data.softDeleteDocumentsByLocation(namespace, key, actorId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentService.softDeleteByKey key=${key} namespace=${namespace}`, "Could not remove the document");
    }
  }
}
