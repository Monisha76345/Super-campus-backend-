import {
  COMMUNITY_ADMIN_ROLE_KEYS,
  DEFAULT_AUTHOR_NAME,
  DEFAULT_AUTHOR_ROLE,
  USN_PREFIX_PATTERN,
} from "../constants/community.constants";
import type {
  AuthorAccountRecord,
  AuthorDirectoryInfo,
  AuthorIdentity,
} from "../types/community.types";

function capitalizeNameParts(parts: string[]): string {
  const raw = parts.join(" ");
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function emailLocalPart(email: string | undefined | null): string | undefined {
  return email?.split("@")[0];
}

/** Returns the readable name for login-style names (`1nt22ec012.kavya` -> `Kavya`), or null when the name is not in that format. */
export function formatUsnStyleName(name: string | null | undefined): string | null {
  if (!name || !name.includes(".")) return null;
  const parts = name.split(".");
  if (parts.length > 1 && USN_PREFIX_PATTERN.test(parts[0])) {
    return capitalizeNameParts(parts.slice(1));
  }
  return null;
}

export function buildAuthorDirectoryInfo(record: AuthorAccountRecord): AuthorDirectoryInfo {
  let fullName = record.loginId?.split("@")[0] || DEFAULT_AUTHOR_NAME;
  let usn: string | null = null;

  if (record.directory?.fullName) {
    fullName = record.directory.fullName;
  }
  if (record.directory?.usn) {
    usn = record.directory.usn;
  }

  return { fullName: formatUsnStyleName(fullName) ?? fullName, loginId: record.loginId, usn };
}

export function resolveAuthorIdentity(info: AuthorDirectoryInfo | null, email: string | undefined): AuthorIdentity {
  const emailPrefix = emailLocalPart(email);
  let authorName = DEFAULT_AUTHOR_NAME;
  let authorHandle = email ? `@${emailPrefix}` : null;

  if (info?.fullName) {
    authorName = info.fullName;
    if (info.loginId) {
      authorHandle = `@${info.loginId.split("@")[0]}`;
    }
  } else {
    const fallbackName = emailPrefix || DEFAULT_AUTHOR_NAME;
    authorName = fallbackName.includes(".") ? capitalizeNameParts(fallbackName.split(".").slice(1)) : fallbackName;
  }

  return { authorName, authorHandle };
}

export function resolveCommentAuthorName(email: string | undefined): string {
  return emailLocalPart(email) || DEFAULT_AUTHOR_NAME;
}

export function resolveAuthorRole(roles: string[] | undefined): string {
  return Array.isArray(roles) && roles.length > 0 ? roles[0] : DEFAULT_AUTHOR_ROLE;
}

export function isCommunityAdmin(roles: string[] | undefined): boolean {
  const normalizedRoles = (roles || []).map((role) => String(role).toLowerCase().replace(/[-_]/g, ""));
  return COMMUNITY_ADMIN_ROLE_KEYS.some((adminRole) => normalizedRoles.includes(adminRole));
}
