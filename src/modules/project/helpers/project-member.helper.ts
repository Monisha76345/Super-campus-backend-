import { ROLES } from "src/core/common/constants/roles";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { DEFAULT_CAMPUS_MEMBER_NAME } from "../constants/project.constants";
import {
  CampusDirectoryProfile,
  ProjectCreatorProfile,
  ProjectMemberIdentity,
  ProjectMemberPayload,
} from "../types/project.types";

function emailLocalPart(email: string | undefined): string | undefined {
  return email?.split("@")[0];
}

function resolveRoleFromToken(user: ProjectMemberPayload): string {
  const userRoles = (user.roles || []).map((role: string) => role.toUpperCase());
  if (userRoles.includes(ROLES.FACULTY)) return ROLES.FACULTY;
  if (userRoles.includes(ROLES.ALUMNI)) return ROLES.ALUMNI;
  return ROLES.STUDENT;
}

export function resolveCreatorProfile(
  user: ProjectMemberPayload,
  directory: CampusDirectoryProfile | null,
): ProjectCreatorProfile {
  if (directory) {
    return {
      creatorName: directory.fullName || emailLocalPart(user.email) || DEFAULT_CAMPUS_MEMBER_NAME,
      creatorRole: directory.role || null,
      creatorUsn: directory.usn || null,
      creatorDepartment: directory.department || null,
      creatorEmployeeId: directory.role === ROLES.FACULTY ? directory.usn : null,
      creatorBatch: directory.batch || null,
    };
  }
  return {
    creatorName: user.name || user.fullName || emailLocalPart(user.email) || DEFAULT_CAMPUS_MEMBER_NAME,
    creatorUsn: user.usn || null,
    creatorRole: resolveRoleFromToken(user),
  };
}

export function canManageProject(user: JwtPayload, creatorId: string): boolean {
  const isOwner = creatorId === user.sub;
  const isAdmin = user.roles?.includes(ROLES.CAMPUS_ADMIN) || user.roles?.includes(ROLES.SUPER_ADMIN);
  return isOwner || Boolean(isAdmin);
}

export function resolveMemberIdentity(
  user: ProjectMemberPayload,
  directory: CampusDirectoryProfile | null,
): ProjectMemberIdentity {
  return {
    name: directory?.fullName || user.name || user.fullName || emailLocalPart(user.email) || DEFAULT_CAMPUS_MEMBER_NAME,
    role: directory?.role || (user.roles && user.roles[0] ? user.roles[0] : ROLES.STUDENT),
  };
}
