import { Injectable, Logger } from "@nestjs/common";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DirectoryRole } from "../entity/enums/directory-role.enum";
import {
  joinDirectoryMembers,
  joinUserDirectoryProfiles,
  pickLoginDirectory,
  toDirectorySearchPattern,
} from "../helpers/user-directory.helper";
import { UserMapper } from "../mapper/user.mapper";
import type {
  DirectoryLoginLookup,
  DirectoryMemberPage,
  DirectoryMemberPageSearch,
  DirectoryPersonSummary,
  UserDirectoryProfile,
} from "../types/user-directory.types";
import { UserDataService } from "./user-data.service";

/** Read-only directory lookups for other modules. Returns plain objects, never entities. */
@Injectable()
export class UserDirectoryService {
  private readonly logger = new Logger(UserDirectoryService.name);

  constructor(private readonly data: UserDataService) {}

  /**
   * Accounts for the given user ids with their directory row (null when unlinked) and profile photo.
   * Unknown or soft-deleted user ids are left out; order follows the database, not `userIds`.
   */
  async findUserDirectoryProfiles(namespace: string, userIds: string[]): Promise<UserDirectoryProfile[]> {
    try {
      this.logger.debug(`Loading directory profiles of ${userIds.length} user(s) on ${namespace}`);
      const uniqueIds = [...new Set(userIds.filter(Boolean))];
      if (!uniqueIds.length) return [];
      const users = await this.data.findUsersByIds(namespace, uniqueIds);
      if (!users.length) return [];
      const directoryIds = [...new Set(users.map((user) => user.directoryId).filter(Boolean))];
      const directories = await this.data.findDirectoriesByIds(namespace, directoryIds);
      const photos = await this.data.findProfilePhotosByUserIds(namespace, users.map((user) => user.id));
      return joinUserDirectoryProfiles(users, directories, photos);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserDirectoryService.findUserDirectoryProfiles namespace=${namespace} count=${userIds.length}`,
        "Could not load the member details",
      );
    }
  }

  /**
   * One page of the directory search (name, USN, or college email) over rows linked to an ACTIVE account
   * other than `excludeUserId`, ordered by full name then id. `directory` is always set on the profiles.
   */
  async searchDirectoryMembersPage(namespace: string, search: DirectoryMemberPageSearch): Promise<DirectoryMemberPage> {
    try {
      this.logger.debug(
        `Searching a page of directory members on ${namespace} search=${JSON.stringify(redactSecrets(search))}`,
      );
      const [directories, total] = await this.data.searchActiveDirectoryMembersPage(namespace, {
        searchPattern: toDirectorySearchPattern(search.query),
        role: search.role,
        batch: search.batch,
        excludeUserId: search.excludeUserId,
        excludeUserIds: search.excludeUserIds,
        skip: search.skip,
        take: search.take,
      });
      if (!directories.length) return { profiles: [], total };
      const users = await this.data.findActiveUsersByDirectoryIdsExcept(
        namespace,
        directories.map((directory) => directory.id),
        search.excludeUserId,
        search.excludeUserIds,
      );
      if (!users.length) return { profiles: [], total };
      const photos = await this.data.findProfilePhotosByUserIds(namespace, users.map((user) => user.id));
      return { profiles: joinDirectoryMembers(directories, users, photos), total };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserDirectoryService.searchDirectoryMembersPage namespace=${namespace} excludeUserId=${search.excludeUserId ?? "none"}`,
        "Could not search the campus directory",
      );
    }
  }

  /**
   * First account linked to any of the first `lookupLimit` directory rows with one of `roles`
   * (e.g. a placement admin). Null when none of those rows has an account.
   */
  async findFirstMemberWithRoles(
    namespace: string,
    roles: DirectoryRole[],
    lookupLimit: number,
  ): Promise<UserDirectoryProfile | null> {
    try {
      this.logger.debug(`Finding the first member with roles ${roles.join(",")} on ${namespace}`);
      const directories = await this.data.findDirectoriesByRoles(namespace, roles, lookupLimit);
      if (!directories.length) return null;
      const user = await this.data.findFirstUserByDirectoryIds(
        namespace,
        directories.map((directory) => directory.id),
      );
      if (!user) return null;
      const directory = directories.find((row) => row.id === user.directoryId) ?? directories[0];
      const photos = await this.data.findProfilePhotosByUserIds(namespace, [user.id]);
      return UserMapper.toUserDirectoryProfile(user, directory, photos[0]?.photoKey ?? null);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserDirectoryService.findFirstMemberWithRoles namespace=${namespace}`,
        "Could not load the campus member",
      );
    }
  }

  /** Directory row linked to `userId`, else the row with `collegeEmail`. Null when neither matches. */
  async findDirectoryForLogin(namespace: string, lookup: DirectoryLoginLookup): Promise<DirectoryPersonSummary | null> {
    try {
      this.logger.debug(`Finding the directory row of user ${lookup.userId ?? "none"} on ${namespace}`);
      const rows = await this.data.findDirectoriesForLogin(namespace, lookup);
      const directory = pickLoginDirectory(rows, lookup);
      return directory ? UserMapper.toDirectoryPerson(directory) : null;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserDirectoryService.findDirectoryForLogin namespace=${namespace} userId=${lookup.userId ?? "none"}`,
        "Could not load your campus directory profile",
      );
    }
  }
}
