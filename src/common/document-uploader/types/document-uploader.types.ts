import { Readable } from "stream";

export type DocumentUploadMeta = {
  entityType: string;
  entityId: string;
  refType: string;
  refId: string;
};

export type DocumentTargetFields = {
  entityType?: string;
  entityId?: string;
  refType?: string;
  refId?: string;
};

export type UploadedDocument = {
  key: string;
  fileName: string;
  url: string;
  documentId: number;
};

export type DeletedDocument = {
  message: string;
};

export type DocumentPreview = {
  statusCode: number;
  headers: Record<string, string>;
  body: Readable | Buffer;
};

export type ByteArrayBody = {
  transformToByteArray: () => Promise<Uint8Array>;
};
