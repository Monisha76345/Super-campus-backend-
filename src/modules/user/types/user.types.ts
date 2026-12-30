import { MobileRole } from "src/core/auth/utils/mobile-role";
import { NamespaceDbConfig } from "src/config/database.config";
import { ACCOUNT_DELETION_REASONS, PROFILE_LIST_FIELDS, THEME_OPTIONS } from "../constants/user.constants";
import { CampusDirectory } from "../entity/campus-directory.model";
import { GlobalLogin } from "../entity/global-login.model";
import { EducationItem, ExperienceItem, SkillItem } from "../entity/profile-items";
import { UserProfile } from "../entity/profile.model";
import { UserAccount } from "../entity/user.model";

/** Account facts the auth layer turns into a login response. Not an HTTP body. */
export interface SessionAccount {
  id: string;
  email: string;
  fullName: string;
  role: string;
  mobileRole: MobileRole;
  tenantId: string;
  hostelite: boolean;
  changePasswordRequired: boolean;
  theme: string;
}

export type LoginLookup =
  | { kind: "ok"; account: SessionAccount }
  | { kind: "missing" }
  | { kind: "invalid" }
  | { kind: "pending" }
  | { kind: "awaiting-approval" }
  | { kind: "needs-mobile" }
  | { kind: "needs-otp" }
  | { kind: "use-usn" }
  | { kind: "disabled" };

export type AccountDeletionReason = (typeof ACCOUNT_DELETION_REASONS)[number];

export type ThemeOption = (typeof THEME_OPTIONS)[number];

export interface LocatedDirectory {
  tenantId: string;
  directory: CampusDirectory;
}

export interface PasswordResetToken {
  resetToken: string;
}

export type AppleAuthResult =
  | { linked: true; account: SessionAccount }
  | { linked: false; linkToken: string };

export interface SocialActivationOptions {
  appleSub?: string | null;
}

export interface StudentOutpassInfo {
  fullName: string;
  usn: string | null;
  isHostelite: boolean;
  parentPhone: string | null;
}

export interface FoodCustomerContact {
  phone: string;
  profileName: string;
}

export type ImportRowOutcome = "created" | "updated" | "skipped";

export interface ImportRowResult {
  kind: ImportRowOutcome;
  directory: CampusDirectory;
  loginId: string | null;
  clearLogin: boolean;
}

export interface DirectoryTemplateFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

export type ProfileListField = (typeof PROFILE_LIST_FIELDS)[number];

export type ProfileListItem = EducationItem | ExperienceItem | SkillItem;

export interface SplitFullName {
  first: string;
  rest: string[];
}

export interface UserIdRow {
  id: string;
}

export interface SchemaDatabaseConfig {
  namespaces: string[];
  getConnectionConfig: (namespace: string) => NamespaceDbConfig;
}

export interface SchemaMigrationFile {
  name: string;
  statements: string[];
}

export interface MysqlDriverError {
  errno?: number;
  code?: string;
}

export interface TenantNamespacesConfig {
  namespaces: string[];
}

/** Persistence calls available inside `UserDataService.transaction`; every call shares one database transaction. */
export interface UserTransaction {
  findDirectoryById(id: string): Promise<CampusDirectory | null>;
  findDirectoryByUsn(usn: string): Promise<CampusDirectory | null>;
  findDirectoryByCollegeEmail(collegeEmail: string): Promise<CampusDirectory | null>;
  saveDirectory(row: CampusDirectory): Promise<CampusDirectory>;
  findUserById(id: string): Promise<UserAccount | null>;
  findUserByDirectoryId(directoryId: string): Promise<UserAccount | null>;
  findUserByAppleSub(appleSub: string): Promise<UserAccount | null>;
  saveUser(row: UserAccount): Promise<UserAccount>;
  softDeleteUserAccount(user: UserAccount): Promise<void>;
  findProfileByUserId(userId: string): Promise<UserProfile | null>;
  saveProfile(row: UserProfile): Promise<UserProfile>;
  softDeleteProfile(profile: UserProfile): Promise<void>;
  findGlobalByLoginId(loginId: string): Promise<GlobalLogin | null>;
  findGlobalByDirectory(tenantId: string, directoryId: string): Promise<GlobalLogin | null>;
  saveGlobalLogin(row: GlobalLogin): Promise<GlobalLogin>;
  removeGlobalLogin(id: string): Promise<void>;
}
