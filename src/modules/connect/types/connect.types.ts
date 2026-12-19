import { CampusDirectory } from "src/modules/user/entity/campus-directory.model";
import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { UserProfile } from "src/modules/user/entity/profile.model";
import { UserAccount } from "src/modules/user/entity/user.model";
import type { CreateClubAchievementDto } from "../dto/request/create-club.req.dto";
import { CampusConnection } from "../entity/campus-connection.model";
import { CampusClub } from "../entity/campus-club.model";

export type ClubAchievementInput = CreateClubAchievementDto | string;

export interface ClubMemberItem {
  userId: string;
  fullName: string;
  clubRole: string;
  department: string;
  batch?: string;
  usn?: string | null;
  initials: string;
  isLead: boolean;
}

export interface ClubAchievementItem {
  id: string;
  clubId: string;
  title: string;
  description: string;
  badgeText: string;
  date: string;
}

export type ClubSeed = Omit<CampusClub, "overview" | "achievementsData" | "createdAt" | "updatedAt">;

export interface MemberRecord {
  user: UserAccount;
  directory: CampusDirectory;
  profile: UserProfile | null;
}

export interface ConnectionMemberRecord extends MemberRecord {
  connection: CampusConnection;
}

export interface CreatorProfile {
  fullName: string;
  role: string;
  photoKey: string | null;
  email: string | null;
}

export interface PlacementAdminProfile extends CreatorProfile {
  id: string;
}

export interface MemberSearchOptions {
  role?: string;
  batch?: string;
  query?: string;
}

export interface MemberSearchFilter {
  role?: DirectoryRole;
  batch?: string;
  searchPattern?: string;
}

export interface ConnectionLookup {
  status: string;
  connectionId: string;
  isRequester: boolean;
}