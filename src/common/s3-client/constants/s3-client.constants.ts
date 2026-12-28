export const STORAGE_DEFAULT_ENDPOINT = "127.0.0.1";

export const STORAGE_DEFAULT_PORT = 9000;

export const STORAGE_DEFAULT_BUCKET = "supercampus-storage";

export const STORAGE_REGION = "us-east-1";

export const STORAGE_LOCAL_FALLBACK_DIR = "uploads";

export const STORAGE_META_FILE_SUFFIX = ".meta.json";

export const STORAGE_UNSAFE_KEY_CHARACTERS = /[^a-zA-Z0-9_-]/g;

export const STORAGE_DEFAULT_FILENAME = "file";

export const STORAGE_DEFAULT_UPLOAD_MIME_TYPE = "image/jpeg";

export const STORAGE_GENERIC_MIME_TYPE = "application/octet-stream";

export const STORAGE_METADATA_KEYS = {
  CONTENT_TYPE: "Content-Type",
  MIME_TYPE: "x-amz-meta-mimetype",
  FILENAME: "x-amz-meta-filename",
} as const;
