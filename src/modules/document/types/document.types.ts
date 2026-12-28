import { DocumentRefType } from "../entity/enums/document-ref-type.enum";
import { DocumentStatus } from "../entity/enums/document-status.enum";
import { DocumentType } from "../entity/enums/document-type.enum";

export interface NewDocumentMetaInput {
  entityType: string;
  entityId: string;
  refType: string;
  refId: string;
  actorId: string | null;
}

export interface NewDocumentInput {
  name: string;
  refId: string;
  refType: DocumentRefType;
  type: DocumentType;
  mimeType: string;
  location: string;
  contentId: string;
  url: string;
  status: DocumentStatus;
  actorId: string | null;
}

export interface DocumentMetaCriteria {
  entityType: string;
  entityId: string;
  refType?: string;
  refId?: string;
}
