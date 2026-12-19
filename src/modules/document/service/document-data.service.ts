import { Injectable, Logger } from "@nestjs/common";
import { FindOptionsWhere } from "typeorm";
import { DbClientService } from "src/core/database/db-client.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DocumentMetaInfo } from "src/common/document-uploader/models/documentmetainfo.model";
import { Document } from "../entity/document.model";
import { DocumentRepository } from "../repository/document.repository";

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

  async saveMeta(namespace: string, meta: Partial<DocumentMetaInfo>): Promise<DocumentMetaInfo> {
    try {
      this.logger.debug(`Saving document metadata ${meta.id ?? "(new)"} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveMeta(meta);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.saveMeta metaId=${meta.id ?? "new"} namespace=${namespace}`, "Could not save the document details");
    }
  }

  async findMeta(namespace: string, where: FindOptionsWhere<DocumentMetaInfo>): Promise<DocumentMetaInfo[]> {
    try {
      this.logger.debug(`Finding document metadata where ${JSON.stringify(where)} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findMeta(where);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.findMeta namespace=${namespace}`, "Could not load the documents");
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

  async removeMeta(namespace: string, id: string): Promise<void> {
    try {
      this.logger.debug(`Removing document metadata ${id} in namespace ${namespace}`);
      await (await this.repo(namespace)).removeMeta(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.removeMeta metaId=${id} namespace=${namespace}`, "Could not remove the document");
    }
  }

  async softRemoveMeta(namespace: string, entity: DocumentMetaInfo): Promise<void> {
    try {
      this.logger.debug(`Soft removing document metadata ${entity.id} in namespace ${namespace}`);
      await (await this.repo(namespace)).softRemoveMeta(entity);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.softRemoveMeta metaId=${entity.id} namespace=${namespace}`, "Could not remove the document");
    }
  }

  async saveDocument(namespace: string, doc: Partial<Document>): Promise<Document> {
    try {
      this.logger.debug(`Saving document ${doc.id ?? "(new)"} refType=${doc.refType} refId=${doc.refId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveDocument(doc);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.saveDocument refId=${doc.refId} namespace=${namespace}`, "Could not save the document");
    }
  }

  async findDocumentByLocation(namespace: string, location: string): Promise<Document | null> {
    try {
      this.logger.debug(`Loading document at location ${location} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findDocumentByLocation(location);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.findDocumentByLocation location=${location} namespace=${namespace}`, "Could not load the document");
    }
  }

  async softRemoveDocument(namespace: string, entity: Document): Promise<void> {
    try {
      this.logger.debug(`Soft removing document ${entity.id} in namespace ${namespace}`);
      await (await this.repo(namespace)).softRemoveDocument(entity);
    } catch (error) {
      rethrowServiceError(error, this.logger, `DocumentDataService.softRemoveDocument documentId=${entity.id} namespace=${namespace}`, "Could not remove the document");
    }
  }
}
