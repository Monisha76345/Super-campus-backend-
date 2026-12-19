import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import {
  DEFAULT_PLACEMENT_ADMIN,
  MEMBER_BATCH_FILTER_ALL,
  MEMBER_ROLE_FILTER_ALL,
} from "../constants/connect.constants";
import type {
  CreatorProfile,
  MemberRecord,
  MemberSearchFilter,
  MemberSearchOptions,
  PlacementAdminProfile,
} from "../types/connect.types";

function resolveDirectoryRoleFilter(role: string | undefined): DirectoryRole | undefined {
  if (!role || role.toLowerCase() === MEMBER_ROLE_FILTER_ALL) return undefined;
  const normalizedRole = role.toUpperCase();
  if (normalizedRole === "ALUMNI") return DirectoryRole.ALUMNI;
  if (normalizedRole === "STUDENTS" || normalizedRole === "STUDENT") return DirectoryRole.STUDENT;
  if (normalizedRole === "FACULTY") return DirectoryRole.FACULTY;
  return undefined;
}

export function buildMemberSearchFilter(options: MemberSearchOptions): MemberSearchFilter {
  const filter: MemberSearchFilter = {};
  const role = resolveDirectoryRoleFilter(options.role);
  if (role) {
    filter.role = role;
  }
  if (options.batch && !MEMBER_BATCH_FILTER_ALL.includes(options.batch.toLowerCase())) {
    filter.batch = options.batch.trim();
  }
  if (options.query && options.query.trim()) {
    filter.searchPattern = `%${options.query.trim().toLowerCase()}%`;
  }
  return filter;
}

export function buildCreatorProfileMap(records: MemberRecord[]): Map<string, CreatorProfile> {
  const map = new Map<string, CreatorProfile>();
  for (const { user, directory, profile } of records) {
    map.set(user.id, {
      fullName: directory.fullName,
      role: directory.role,
      photoKey: profile?.photoKey || null,
      email: directory.collegeEmail || directory.personalEmail || null,
    });
  }
  return map;
}

export function toPlacementAdminProfile(record: MemberRecord | null): PlacementAdminProfile {
  if (!record) return DEFAULT_PLACEMENT_ADMIN;
  return {
    id: record.user.id,
    fullName: record.directory.fullName || DEFAULT_PLACEMENT_ADMIN.fullName,
    role: record.directory.role || DEFAULT_PLACEMENT_ADMIN.role,
    photoKey: record.profile?.photoKey || null,
    email: record.directory.collegeEmail || null,
  };
}
