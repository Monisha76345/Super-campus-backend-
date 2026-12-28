import { AccountStatus } from "../entity/enums/account-status.enum";
import { DirectoryRole } from "../entity/enums/directory-role.enum";
import { DirectoryStatus } from "../entity/enums/directory-status.enum";

/** Campus directory facts other modules may show about a person. Not an entity. */
export interface DirectoryPersonSummary {
  directoryId: string;
  userId: string | null;
  usn: string;
  fullName: string;
  collegeEmail: string;
  personalEmail: string | null;
  role: DirectoryRole;
  status: DirectoryStatus;
  department: string | null;
  batch: string | null;
  program: string | null;
}

/** One login account with its directory row (when linked) and profile photo. Not an entity. */
export interface UserDirectoryProfile {
  userId: string;
  loginId: string;
  accountStatus: AccountStatus;
  directory: DirectoryPersonSummary | null;
  photoKey: string | null;
}

export interface DirectoryMemberPageSearch {
  /** Free text matched case-insensitively against full name, USN, and college email. */
  query?: string;
  role?: DirectoryRole;
  batch?: string;
  excludeUserId?: string;
  excludeUserIds?: string[];
  skip: number;
  take: number;
}

export interface DirectoryMemberPage {
  profiles: UserDirectoryProfile[];
  /** Directory rows matching the search that are linked to an active account other than `excludeUserId`. */
  total: number;
}

export interface DirectoryMemberPageFilter {
  searchPattern?: string;
  role?: DirectoryRole;
  batch?: string;
  excludeUserId?: string;
  excludeUserIds?: string[];
  skip: number;
  take: number;
}

export interface DirectoryLoginLookup {
  userId?: string;
  collegeEmail?: string;
}
