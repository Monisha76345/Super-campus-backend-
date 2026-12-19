import { Injectable, Logger } from "@nestjs/common";
import { DbClientService } from "src/core/database/db-client.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { DocumentMetaInfo } from "src/common/document-uploader/models/documentmetainfo.model";
import { Document } from "../entity/document.model";
import { DocumentRepository } from "../repository/document.repository";
import type { DocumentMetaCriteria } from "../types/document.types";

@Injectable()
export class DocumentDataService {
  private readonly logger = new Logger(DocumentDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<DocumentRepository> {
    try {
      this.logger.debug(`Opening document repository for namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new DocumentRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.repo namespace=${namespace}`, "Could not connect to campus documents");
    }
  }

  async saveMeta(namespace: string, meta: DocumentMetaInfo): Promise<DocumentMetaInfo> {
    try {
      this.logger.debug(`Saving document metadata for ${meta.entityType}/${meta.entityId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveMeta(meta);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.saveMeta entityId=${meta.entityId} namespace=${namespace}`, "Could not save the document details");
    }
  }

  async findMetaPage(
    namespace: string,
    criteria: DocumentMetaCriteria,
    window: PageWindow,
  ): Promise<[DocumentMetaInfo[], number]> {
    try {
      this.logger.debug(
        `Finding document metadata for ${criteria.entityType}/${criteria.entityId} skip=${window.skip} take=${window.take} in namespace ${namespace}`,
      );
      return await (await this.repo(namespace)).findMetaPage(criteria, window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.findMetaPage entityId=${criteria.entityId} namespace=${namespace}`, "Could not load the documents");
    }
  }

  async findMetaById(namespace: string, id: string): Promise<DocumentMetaInfo | null> {
    try {
      this.logger.debug(`Loading document metadata ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findMetaById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.findMetaById metaId=${id} namespace=${namespace}`, "Could not load the document");
    }
  }

  async softDeleteMeta(namespace: string, id: string, actorId: string | null): Promise<void> {
    try {
      this.logger.debug(`Soft deleting document metadata ${id} by ${actorId ?? "anonymous"} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDeleteMeta(id, actorId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.softDeleteMeta metaId=${id} namespace=${namespace}`, "Could not remove the document");
    }
  }

  async saveDocument(namespace: string, doc: Document): Promise<Document> {
    try {
      this.logger.debug(`Saving document refType=${doc.refType} refId=${doc.refId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveDocument(doc);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.saveDocument refId=${doc.refId} namespace=${namespace}`, "Could not save the document");
    }
  }

  async softDeleteDocumentsByLocation(namespace: string, location: string, actorId: string | null): Promise<void> {
    try {
      this.logger.debug(`Soft deleting documents at location ${location} by ${actorId ?? "anonymous"} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDeleteDocumentsByLocation(location, actorId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `DocumentDataService.softDeleteDocumentsByLocation location=${location} namespace=${namespace}`,
        "Could not remove the document",
      );
    }
  }
}
