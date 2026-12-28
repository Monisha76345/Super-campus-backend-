import * as path from "path";
import { STORAGE_META_FILE_SUFFIX, STORAGE_UNSAFE_KEY_CHARACTERS } from "../constants/s3-client.constants";

export function localFilePath(baseDir: string, key: string): string {
  return path.join(baseDir, toSafeStorageKey(key));
}

export function localMetaPath(baseDir: string, key: string): string {
  return path.join(baseDir, `${toSafeStorageKey(key)}${STORAGE_META_FILE_SUFFIX}`);
}

function toSafeStorageKey(key: string): string {
  return key.replace(STORAGE_UNSAFE_KEY_CHARACTERS, "_");
}
