/** Cached objects are stored as JSON; plain strings (e.g. tokens) are stored raw and returned as-is. */
export function parseCachedValue<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return raw as unknown as T;
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The last key segment can be a token, ticket, or email, so logs keep only the key family. */
export function describeCacheKey(key: string): string {
  const lastSeparator = key.lastIndexOf(":");
  return lastSeparator >= 0 ? `${key.slice(0, lastSeparator + 1)}*` : "*";
}
