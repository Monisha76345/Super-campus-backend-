import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import type { UserDirectoryProfile } from "src/modules/user/types/user-directory.types";
import {
  DEFAULT_PLACEMENT_ADMIN,
  MEMBER_BATCH_FILTER_ALL,
  MEMBER_ROLE_FILTER_ALL,
} from "../constants/connect.constants";
import { CampusConnection } from "../entity/campus-connection.model";
import type {
  ConnectionMemberRecord,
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
    filter.query = options.query.trim();
  }
  return filter;
}

/** Members without a linked directory row are not shown anywhere in connect. */
export function toMemberRecord(profile: UserDirectoryProfile | null | undefined): MemberRecord | null {
  if (!profile?.directory) return null;
  return { userId: profile.userId, directory: profile.directory, photoKey: profile.photoKey };
}

export function toMemberRecords(profiles: UserDirectoryProfile[]): MemberRecord[] {
  const records: MemberRecord[] = [];
  for (const profile of profiles) {
    const record = toMemberRecord(profile);
    if (record) records.push(record);
  }
  return records;
}

/** `memberUserIds[i]` is the user shown for `connections[i]`; connections whose member is unknown are dropped. */
export function attachConnectionMembers(
  connections: CampusConnection[],
  memberUserIds: string[],
  profiles: UserDirectoryProfile[],
): ConnectionMemberRecord[] {
  const recordByUserId = new Map(toMemberRecords(profiles).map((record) => [record.userId, record]));
  const results: ConnectionMemberRecord[] = [];
  connections.forEach((connection, index) => {
    const record = recordByUserId.get(memberUserIds[index]);
    if (record) {
      results.push({ ...record, connection });
    }
  });
  return results;
}

export function buildCreatorProfileMap(records: MemberRecord[]): Map<string, CreatorProfile> {
  const map = new Map<string, CreatorProfile>();
  for (const { userId, directory, photoKey } of records) {
    map.set(userId, {
      fullName: directory.fullName,
      role: directory.role,
      photoKey: photoKey || null,
      email: directory.collegeEmail || directory.personalEmail || null,
    });
  }
  return map;
}

export function toPlacementAdminProfile(record: UserDirectoryProfile | null): PlacementAdminProfile {
  if (!record) return DEFAULT_PLACEMENT_ADMIN;
  return {
    id: record.userId,
    fullName: record.directory?.fullName || DEFAULT_PLACEMENT_ADMIN.fullName,
    role: record.directory?.role || DEFAULT_PLACEMENT_ADMIN.role,
    photoKey: record.photoKey || null,
    email: record.directory?.collegeEmail || null,
  };
}
