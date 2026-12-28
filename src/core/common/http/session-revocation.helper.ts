import { USER_REVOKED_CACHE_PREFIX } from "../constants/session-revocation.constants";

export function buildRevokedUserCacheKey(tenantId: string, userId: string): string {
  return `${USER_REVOKED_CACHE_PREFIX}:${tenantId}:${userId}`;
}
