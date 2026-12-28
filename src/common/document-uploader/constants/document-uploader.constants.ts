export const DEFAULT_DOCUMENT_REF_TYPE = "other";

export const DEFAULT_DOCUMENT_REF_ID = "1";

export const DOCUMENT_NAME_PREFIX_LENGTH = 8;

export const DOCUMENT_SAFE_NAME_MAX_LENGTH = 60;

export const DOCUMENT_NAME_MAX_LENGTH = 100;

export const DOCUMENT_MIME_TYPE_MAX_LENGTH = 127;

export const DOCUMENT_DEFAULT_FILENAME = "file";

export const DOCUMENT_UNSAFE_NAME_CHARACTERS = /[^a-zA-Z0-9.]/g;

export const DOCUMENT_IMAGE_MIME_PREFIX = "image/";

export const DOCUMENT_GENERIC_MIME_TYPE = "application/octet-stream";

export const VIDEO_PREVIEW_TYPE = "video";

export const VIDEO_FILE_EXTENSION = ".mp4";

export const VIDEO_MIME_TYPE = "video/mp4";

/** `download` query values on the preview endpoint that ask the browser to save the file instead of showing it. */
export const DOCUMENT_DOWNLOAD_FLAG_VALUES: readonly string[] = ["1", "true"];

export const DOCUMENT_UPLOADER_MESSAGES = {
  FILE_REQUIRED: "File is required",
  ENTITY_REQUIRED: "entityType and entityId are required",
  KEY_REQUIRED: "key is required",
  DOCUMENT_NOT_FOUND: "Document not found",
  DOCUMENT_BODY_EMPTY: "Document body is empty",
  DELETED: "Deleted successfully",
} as const;
