import { Injectable, Logger } from "@nestjs/common";
import { DbClientService } from "src/core/database/db-client.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { CampusDirectory } from "../entity/campus-directory.model";
import { DirectoryRole } from "../entity/enums/directory-role.enum";
import { GlobalLogin } from "../entity/global-login.model";
import { ImportBatch } from "../entity/import-batch.model";
import { UserProfile } from "../entity/profile.model";
import { UserAccount } from "../entity/user.model";
import { UserRepository } from "../repository/user.repository";
import type {
  DirectoryLoginLookup,
  DirectoryMemberPageFilter,
} from "../types/user-directory.types";
import type { UserTransaction } from "../types/user.types";

@Injectable()
export class UserDataService {
  private readonly logger = new Logger(UserDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<UserRepository> {
    try {
      this.logger.debug(`Opening user repository on ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new UserRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.repo namespace=${namespace}`, "Could not connect to the campus database");
    }
  }

  async transaction<T>(namespace: string, work: (tx: UserTransaction) => Promise<T>): Promise<T> {
    try {
      this.logger.debug(`Starting user transaction on ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return await manager.transaction((txManager) => work(this.toTransaction(new UserRepository(txManager))));
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.transaction namespace=${namespace}`, "Could not save the changes");
    }
  }

  private toTransaction(repo: UserRepository): UserTransaction {
    return {
      findDirectoryById: (id) => repo.findDirectoryById(id),
      findDirectoryByUsn: (usn) => repo.findDirectoryByUsn(usn),
      findDirectoryByCollegeEmail: (collegeEmail) => repo.findDirectoryByCollegeEmail(collegeEmail),
      saveDirectory: (row) => repo.saveDirectory(row),
      findUserById: (id) => repo.findUserById(id),
      findUserByDirectoryId: (directoryId) => repo.findUserByDirectoryId(directoryId),
      findUserByAppleSub: (appleSub) => repo.findUserByAppleSub(appleSub),
      saveUser: (row) => repo.saveUser(row),
      softDeleteUserAccount: (user) => repo.softDeleteUserAccount(user),
      findProfileByUserId: (userId) => repo.findProfileByUserId(userId),
      saveProfile: (row) => repo.saveProfile(row),
      softDeleteProfile: (profile) => repo.softDeleteProfile(profile),
      findGlobalByLoginId: (loginId) => repo.findGlobalByLoginId(loginId),
      findGlobalByDirectory: (tenantId, directoryId) => repo.findGlobalByDirectory(tenantId, directoryId),
      saveGlobalLogin: (row) => repo.saveGlobalLogin(row),
      removeGlobalLogin: (id) => repo.removeGlobalLogin(id),
    };
  }

  async saveDirectory(namespace: string, row: CampusDirectory): Promise<CampusDirectory> {
    try {
      this.logger.debug(`Saving directory ${row.id} on ${namespace}`);
      return await (await this.repo(namespace)).saveDirectory(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.saveDirectory namespace=${namespace} directoryId=${row.id}`, "Could not save the directory record");
    }
  }

  async findDirectoryById(namespace: string, id: string): Promise<CampusDirectory | null> {
    try {
      this.logger.debug(`Finding directory ${id} on ${namespace}`);
      return await (await this.repo(namespace)).findDirectoryById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findDirectoryById namespace=${namespace} directoryId=${id}`, "Could not load the directory record");
    }
  }

  async findDirectoryByUsn(namespace: string, usn: string): Promise<CampusDirectory | null> {
    try {
      this.logger.debug(`Finding directory by USN ${usn} on ${namespace}`);
      return await (await this.repo(namespace)).findDirectoryByUsn(usn);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findDirectoryByUsn namespace=${namespace} usn=${usn}`, "Could not load the directory record");
    }
  }

  async findDirectoryByCollegeEmail(namespace: string, collegeEmail: string): Promise<CampusDirectory | null> {
    try {
      this.logger.debug(`Finding directory by college email ${collegeEmail} on ${namespace}`);
      return await (await this.repo(namespace)).findDirectoryByCollegeEmail(collegeEmail);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findDirectoryByCollegeEmail namespace=${namespace}`, "Could not load the directory record");
    }
  }

  async findPendingAlumni(namespace: string, window: PageWindow): Promise<[CampusDirectory[], number]> {
    try {
      this.logger.debug(`Finding pending alumni on ${namespace} skip=${window.skip} take=${window.take}`);
      return await (await this.repo(namespace)).findPendingAlumni(window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findPendingAlumni namespace=${namespace}`, "Could not load pending alumni");
    }
  }

  async findDirectoriesByIds(namespace: string, ids: string[]): Promise<CampusDirectory[]> {
    try {
      this.logger.debug(`Finding ${ids.length} directory row(s) on ${namespace}`);
      return await (await this.repo(namespace)).findDirectoriesByIds(ids);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findDirectoriesByIds namespace=${namespace} count=${ids.length}`, "Could not load the directory records");
    }
  }

  async findDirectoriesByRoles(namespace: string, roles: DirectoryRole[], limit: number): Promise<CampusDirectory[]> {
    try {
      this.logger.debug(`Finding up to ${limit} directory row(s) with roles ${roles.join(",")} on ${namespace}`);
      return await (await this.repo(namespace)).findDirectoriesByRoles(roles, limit);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findDirectoriesByRoles namespace=${namespace}`, "Could not load the directory records");
    }
  }

  async searchActiveDirectoryMembersPage(
    namespace: string,
    filter: DirectoryMemberPageFilter,
  ): Promise<[CampusDirectory[], number]> {
    try {
      this.logger.debug(
        `Searching active directory members on ${namespace} role=${filter.role ?? "any"} batch=${filter.batch ?? "any"} skip=${filter.skip} take=${filter.take}`,
      );
      return await (await this.repo(namespace)).searchActiveDirectoryMembersPage(filter);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserDataService.searchActiveDirectoryMembersPage namespace=${namespace}`,
        "Could not search the campus directory",
      );
    }
  }

  async findDirectoriesForLogin(namespace: string, lookup: DirectoryLoginLookup): Promise<CampusDirectory[]> {
    try {
      this.logger.debug(`Finding directory rows for user ${lookup.userId ?? "none"} or college email on ${namespace}`);
      return await (await this.repo(namespace)).findDirectoriesForLogin(lookup);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserDataService.findDirectoriesForLogin namespace=${namespace} userId=${lookup.userId ?? "none"}`,
        "Could not load the directory record",
      );
    }
  }

  async saveUser(namespace: string, row: UserAccount): Promise<UserAccount> {
    try {
      this.logger.debug(`Saving user ${row.id} on ${namespace}`);
      return await (await this.repo(namespace)).saveUser(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.saveUser namespace=${namespace} userId=${row.id}`, "Could not save the account");
    }
  }

  async findUserById(namespace: string, id: string): Promise<UserAccount | null> {
    try {
      this.logger.debug(`Finding user ${id} on ${namespace}`);
      return await (await this.repo(namespace)).findUserById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findUserById namespace=${namespace} userId=${id}`, "Could not load the account");
    }
  }

  async findUsersByIds(namespace: string, ids: string[]): Promise<UserAccount[]> {
    try {
      this.logger.debug(`Finding ${ids.length} user(s) on ${namespace}`);
      return await (await this.repo(namespace)).findUsersByIds(ids);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findUsersByIds namespace=${namespace} count=${ids.length}`, "Could not load the accounts");
    }
  }

  async findFirstUserByDirectoryIds(namespace: string, directoryIds: string[]): Promise<UserAccount | null> {
    try {
      this.logger.debug(`Finding the first user linked to ${directoryIds.length} directory row(s) on ${namespace}`);
      return await (await this.repo(namespace)).findFirstUserByDirectoryIds(directoryIds);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findFirstUserByDirectoryIds namespace=${namespace}`, "Could not load the account");
    }
  }

  async findActiveUsersByDirectoryIdsExcept(
    namespace: string,
    directoryIds: string[],
    excludeUserId?: string,
    excludeUserIds?: string[],
  ): Promise<UserAccount[]> {
    try {
      this.logger.debug(
        `Finding active users linked to ${directoryIds.length} directory row(s) except ${excludeUserId ?? "none"} on ${namespace}`,
      );
      return await (await this.repo(namespace)).findActiveUsersByDirectoryIdsExcept(
        directoryIds,
        excludeUserId,
        excludeUserIds,
      );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserDataService.findActiveUsersByDirectoryIdsExcept namespace=${namespace}`,
        "Could not load the accounts",
      );
    }
  }

  async findUserByDirectoryId(namespace: string, directoryId: string): Promise<UserAccount | null> {
    try {
      this.logger.debug(`Finding user by directory ${directoryId} on ${namespace}`);
      return await (await this.repo(namespace)).findUserByDirectoryId(directoryId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findUserByDirectoryId namespace=${namespace} directoryId=${directoryId}`, "Could not load the account");
    }
  }

  async findUserByLoginId(namespace: string, loginId: string): Promise<UserAccount | null> {
    try {
      this.logger.debug(`Finding user by login ${loginId} on ${namespace}`);
      return await (await this.repo(namespace)).findUserByLoginId(loginId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findUserByLoginId namespace=${namespace}`, "Could not load the account");
    }
  }

  async findUserByAppleSub(namespace: string, appleSub: string): Promise<UserAccount | null> {
    try {
      this.logger.debug(`Finding user by Apple sub on ${namespace}`);
      return await (await this.repo(namespace)).findUserByAppleSub(appleSub);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findUserByAppleSub namespace=${namespace}`, "Could not load the account");
    }
  }

  async saveBatch(namespace: string, row: ImportBatch): Promise<ImportBatch> {
    try {
      this.logger.debug(`Saving import batch ${row.id} on ${namespace}`);
      return await (await this.repo(namespace)).saveBatch(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.saveBatch namespace=${namespace} batchId=${row.id}`, "Could not save the import batch");
    }
  }

  async saveGlobalLogin(namespace: string, row: GlobalLogin): Promise<GlobalLogin> {
    try {
      this.logger.debug(`Saving global login ${row.id} on ${namespace}`);
      return await (await this.repo(namespace)).saveGlobalLogin(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.saveGlobalLogin namespace=${namespace} globalLoginId=${row.id}`, "Could not save the login");
    }
  }

  async findGlobalByLoginId(namespace: string, loginId: string): Promise<GlobalLogin | null> {
    try {
      this.logger.debug(`Finding global login ${loginId} on ${namespace}`);
      return await (await this.repo(namespace)).findGlobalByLoginId(loginId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findGlobalByLoginId namespace=${namespace}`, "Could not load the login");
    }
  }

  async findGlobalByDirectory(namespace: string, tenantId: string, directoryId: string): Promise<GlobalLogin | null> {
    try {
      this.logger.debug(`Finding global login for directory ${directoryId} of ${tenantId} on ${namespace}`);
      return await (await this.repo(namespace)).findGlobalByDirectory(tenantId, directoryId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findGlobalByDirectory namespace=${namespace} tenantId=${tenantId} directoryId=${directoryId}`, "Could not load the login");
    }
  }

  async removeGlobalLogin(namespace: string, id: string): Promise<void> {
    try {
      this.logger.debug(`Removing global login ${id} on ${namespace}`);
      await (await this.repo(namespace)).removeGlobalLogin(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.removeGlobalLogin namespace=${namespace} globalLoginId=${id}`, "Could not remove the login");
    }
  }

  async saveProfile(namespace: string, row: UserProfile): Promise<UserProfile> {
    try {
      this.logger.debug(`Saving profile ${row.id} on ${namespace}`);
      return await (await this.repo(namespace)).saveProfile(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.saveProfile namespace=${namespace} profileId=${row.id}`, "Could not save the profile");
    }
  }

  async findProfileByUserId(namespace: string, userId: string): Promise<UserProfile | null> {
    try {
      this.logger.debug(`Finding profile of user ${userId} on ${namespace}`);
      return await (await this.repo(namespace)).findProfileByUserId(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findProfileByUserId namespace=${namespace} userId=${userId}`, "Could not load the profile");
    }
  }

  async findProfileByHandle(namespace: string, handle: string): Promise<UserProfile | null> {
    try {
      this.logger.debug(`Finding profile by handle ${handle} on ${namespace}`);
      return await (await this.repo(namespace)).findProfileByHandle(handle);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findProfileByHandle namespace=${namespace} handle=${handle}`, "Could not load the profile");
    }
  }

  async findProfilePhotosByUserIds(namespace: string, userIds: string[]): Promise<UserProfile[]> {
    try {
      this.logger.debug(`Finding profile photos of ${userIds.length} user(s) on ${namespace}`);
      return await (await this.repo(namespace)).findProfilePhotosByUserIds(userIds);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findProfilePhotosByUserIds namespace=${namespace} count=${userIds.length}`, "Could not load the profile photos");
    }
  }

  async findUserIdsByRoles(namespace: string, roles: DirectoryRole[]): Promise<string[]> {
    try {
      this.logger.debug(`Finding user ids with roles ${roles.join(",")} on ${namespace}`);
      return await (await this.repo(namespace)).findUserIdsByRoles(roles);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findUserIdsByRoles namespace=${namespace}`, "Could not load the users");
    }
  }

  async softDeleteUserAccount(namespace: string, user: UserAccount): Promise<void> {
    try {
      this.logger.debug(`Soft-deleting user ${user.id} on ${namespace}`);
      await (await this.repo(namespace)).softDeleteUserAccount(user);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.softDeleteUserAccount namespace=${namespace} userId=${user.id}`, "Could not delete the account");
    }
  }

  async softDeleteProfile(namespace: string, profile: UserProfile): Promise<void> {
    try {
      this.logger.debug(`Soft-deleting profile ${profile.id} on ${namespace}`);
      await (await this.repo(namespace)).softDeleteProfile(profile);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.softDeleteProfile namespace=${namespace} profileId=${profile.id}`, "Could not delete the profile");
    }
  }

  async findUsersDueForHardDelete(namespace: string, cutoff: Date): Promise<UserAccount[]> {
    try {
      this.logger.debug(`Finding users deleted before ${cutoff.toISOString()} on ${namespace}`);
      return await (await this.repo(namespace)).findUsersDueForHardDelete(cutoff);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.findUsersDueForHardDelete namespace=${namespace}`, "Could not load the deleted accounts");
    }
  }

  /**
   * Hard-delete personal account artifacts owned by the user module only (approved account-purge exception).
   * Does NOT delete campus_directory, outpass, payments, or other institutional records.
   */
  async hardDeleteAccountCascade(namespace: string, userId: string): Promise<void> {
    try {
      this.logger.debug(`Hard-deleting account artifacts of user ${userId} on ${namespace}`);
      const repo = await this.repo(namespace);
      await repo.unlinkDirectoryUser(userId);
      await repo.hardDeleteProfileByUserId(userId);
      await repo.hardDeleteUserAccount(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserDataService.hardDeleteAccountCascade namespace=${namespace} userId=${userId}`, "Could not delete the account");
    }
  }
}
