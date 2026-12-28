import { DocumentMetaInfo } from "src/common/document-uploader/models/documentmetainfo.model";
import { DocumentMetaResDto } from "../dto/response/document-meta.res.dto";
import { Document } from "../entity/document.model";
import type { NewDocumentInput, NewDocumentMetaInput } from "../types/document.types";

export class DocumentMapper {
  static toMetaEntity(input: NewDocumentMetaInput): DocumentMetaInfo {
    const row = new DocumentMetaInfo();
    row.entityType = input.entityType;
    row.entityId = input.entityId;
    row.refType = input.refType;
    row.refId = input.refId;
    row.userId = input.actorId;
    row.createdBy = input.actorId;
    row.updatedBy = input.actorId;
    return row;
  }

  static toDocumentEntity(input: NewDocumentInput): Document {
    const row = new Document();
    row.name = input.name;
    row.refId = input.refId;
    row.refType = input.refType;
    row.type = input.type;
    row.mimeType = input.mimeType;
    row.location = input.location;
    row.contentId = input.contentId;
    row.url = input.url;
    row.status = input.status;
    row.createdBy = input.actorId;
    row.updatedBy = input.actorId;
    return row;
  }

  static toMetaResponse(row: DocumentMetaInfo): DocumentMetaResDto {
    return {
      id: row.id,
      refId: row.refId ?? null,
      refType: row.refType ?? null,
      entityId: row.entityId ?? null,
      entityType: row.entityType ?? null,
      userId: row.userId ?? null,
      createdAt: new Date(row.createdAt).toISOString(),
      createdBy: row.createdBy ?? null,
      updatedAt: new Date(row.updatedAt).toISOString(),
      updatedBy: row.updatedBy ?? null,
    };
  }
}
