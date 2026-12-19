import { EntityManager, FindOptionsWhere } from "typeorm";
import { DocumentMetaInfo } from "src/common/document-uploader/models/documentmetainfo.model";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { Document } from "../entity/document.model";
import type { DocumentMetaCriteria } from "../types/document.types";

export class DocumentRepository {
  constructor(private readonly manager: EntityManager) {}

  saveMeta(meta: DocumentMetaInfo): Promise<DocumentMetaInfo> {
    return this.manager.getRepository(DocumentMetaInfo).save(meta);
  }

  findMetaPage(criteria: DocumentMetaCriteria, window: PageWindow): Promise<[DocumentMetaInfo[], number]> {
    const where: FindOptionsWhere<DocumentMetaInfo> = {
      entityType: criteria.entityType,
      entityId: criteria.entityId,
      ...(criteria.refType ? { refType: criteria.refType } : {}),
      ...(criteria.refId ? { refId: criteria.refId } : {}),
    };
    return this.manager.getRepository(DocumentMetaInfo).findAndCount({
      where,
      order: { createdAt: "DESC" },
      skip: window.skip,
      take: window.take,
    });
  }

  findMetaById(id: string): Promise<DocumentMetaInfo | null> {
    return this.manager.getRepository(DocumentMetaInfo).findOne({ where: { id } });
  }

  /** Stamps the deleter in the same statement because `softDelete` alone only sets `deletedAt`. */
  async softDeleteMeta(id: string, actorId: string | null): Promise<void> {
    await this.manager
      .getRepository(DocumentMetaInfo)
      .createQueryBuilder()
      .update(DocumentMetaInfo)
      .set({ deletedAt: () => "CURRENT_TIMESTAMP(6)", ...(actorId ? { deletedBy: actorId, updatedBy: actorId } : {}) })
      .where("id = :id", { id })
      .andWhere("deletedAt IS NULL")
      .execute();
  }

  saveDocument(doc: Document): Promise<Document> {
    return this.manager.getRepository(Document).save(doc);
  }

  async softDeleteDocumentsByLocation(location: string, actorId: string | null): Promise<void> {
    await this.manager
      .getRepository(Document)
      .createQueryBuilder()
      .update(Document)
      .set({ deletedAt: () => "CURRENT_TIMESTAMP(6)", ...(actorId ? { deletedBy: actorId, updatedBy: actorId } : {}) })
      .where("location = :location", { location })
      .andWhere("deletedAt IS NULL")
      .execute();
  }
}
