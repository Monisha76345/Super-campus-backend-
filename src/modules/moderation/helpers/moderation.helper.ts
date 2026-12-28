import {
  MODERATION_ADMIN_ROLE_KEYS,
  MODERATION_CONTENT_SNAPSHOT_MAX_LENGTH,
} from "../constants/moderation.constants";

export function isModerationAdmin(roles: string[] | undefined): boolean {
  if (!Array.isArray(roles)) {
    return false;
  }
  return roles.some((role) => MODERATION_ADMIN_ROLE_KEYS.includes(role.toLowerCase()));
}

export function truncateSnapshot(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.slice(0, MODERATION_CONTENT_SNAPSHOT_MAX_LENGTH);
}

export function mergeUniqueUserIds(first: string[], second: string[]): string[] {
  return Array.from(new Set([...first, ...second].filter(Boolean)));
}
