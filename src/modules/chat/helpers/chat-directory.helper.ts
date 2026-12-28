import type { DirectoryPersonSummary, UserDirectoryProfile } from "src/modules/user/types/user-directory.types";
import {
  CAMPUS_ADMIN_ROLE,
  CAMPUS_RECRUITER_NAME,
  PLACEMENT_CELL_NAME,
  PLACEMENT_OFFICER_ALIASES,
  PLACEMENT_OFFICER_EMAIL,
  PLACEMENT_OFFICER_USER_ID,
  PLACEMENT_TRAINING_DEPARTMENT,
} from "../constants/chat.constants";
import type {
  ChatDirectoryMember,
  ChatDirectoryPerson,
  ChatDirectoryProfileMap,
  ChatDirectoryUser,
} from "../types/chat.types";

export function isPlacementOfficerId(userId: string): boolean {
  return userId === PLACEMENT_OFFICER_USER_ID || PLACEMENT_OFFICER_ALIASES.includes(userId);
}

function toChatDirectoryPerson(directory: DirectoryPersonSummary): Required<ChatDirectoryPerson> {
  return {
    fullName: directory.fullName,
    usn: directory.usn,
    role: directory.role,
    collegeEmail: directory.collegeEmail,
    department: directory.department,
  };
}

/** Stand-in for the placement officer when the campus has no account with that id. */
export function buildPlacementOfficerDirectoryUser(): ChatDirectoryUser {
  return {
    userId: PLACEMENT_OFFICER_USER_ID,
    directory: {
      fullName: PLACEMENT_CELL_NAME,
      role: CAMPUS_ADMIN_ROLE,
      collegeEmail: PLACEMENT_OFFICER_EMAIL,
      department: PLACEMENT_TRAINING_DEPARTMENT,
    },
    photoKey: null,
  };
}

/** Accounts without a directory row (e.g. recruiters) are shown as campus admins named after their login. */
export function toChatDirectoryUser(profile: UserDirectoryProfile): ChatDirectoryUser {
  const directory: ChatDirectoryPerson = profile.directory
    ? toChatDirectoryPerson(profile.directory)
    : {
        fullName: profile.loginId?.split("@")[0] || CAMPUS_RECRUITER_NAME,
        role: CAMPUS_ADMIN_ROLE,
        collegeEmail: profile.loginId,
        department: PLACEMENT_CELL_NAME,
      };
  return { userId: profile.userId, directory, photoKey: profile.photoKey };
}

export function toChatDirectoryMembers(profiles: UserDirectoryProfile[]): ChatDirectoryMember[] {
  const members: ChatDirectoryMember[] = [];
  for (const profile of profiles) {
    if (profile.directory) {
      members.push({ userId: profile.userId, directory: toChatDirectoryPerson(profile.directory), photoKey: profile.photoKey });
    }
  }
  return members;
}

/** Keyed by user id; accounts without a directory row are left out so callers fall back to default names. */
export function toChatDirectoryProfileMap(profiles: UserDirectoryProfile[]): ChatDirectoryProfileMap {
  const map: ChatDirectoryProfileMap = new Map();
  for (const profile of profiles) {
    if (profile.directory) {
      map.set(profile.userId, { directory: toChatDirectoryPerson(profile.directory), photoKey: profile.photoKey });
    }
  }
  return map;
}
