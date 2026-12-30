import { EntityManager, FindOptionsWhere, In, IsNull, Not } from "typeorm";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { CampusDirectory } from "../entity/campus-directory.model";
import { AccountStatus } from "../entity/enums/account-status.enum";
import { DirectoryRole } from "../entity/enums/directory-role.enum";
import { DirectoryStatus } from "../entity/enums/directory-status.enum";
import { GlobalLogin } from "../entity/global-login.model";
import { ImportBatch } from "../entity/import-batch.model";
import { UserProfile } from "../entity/profile.model";
import { UserAccount } from "../entity/user.model";
import { DIRECTORY_LOGIN_LOOKUP_ROWS } from "../constants/user.constants";
import { mergeExcludedUserIds } from "../helpers/user-directory.helper";
import type {
  DirectoryLoginLookup,
  DirectoryMemberPageFilter,
} from "../types/user-directory.types";
import type { UserIdRow } from "../types/user.types";

export class UserRepository {
  constructor(private readonly manager: EntityManager) {}

  saveDirectory(row: CampusDirectory): Promise<CampusDirectory> {
    return this.manager.getRepository(CampusDirectory).save(row);
  }

  findDirectoryById(id: string): Promise<CampusDirectory | null> {
    return this.manager.getRepository(CampusDirectory).findOne({ where: { id } });
  }

  findDirectoryByUsn(usn: string): Promise<CampusDirectory | null> {
    return this.manager.getRepository(CampusDirectory).findOne({ where: { usn } });
  }

  findDirectoryByCollegeEmail(collegeEmail: string): Promise<CampusDirectory | null> {
    return this.manager.getRepository(CampusDirectory).findOne({ where: { collegeEmail } });
  }

  findPendingAlumni(window: PageWindow): Promise<[CampusDirectory[], number]> {
    return this.manager.getRepository(CampusDirectory).findAndCount({
      where: {
        role: DirectoryRole.ALUMNI,
        status: DirectoryStatus.PENDING,
        mobile: Not(IsNull()),
      },
      order: { updatedAt: "DESC" },
      skip: window.skip,
      take: window.take,
    });
  }

  findDirectoriesByIds(ids: string[]): Promise<CampusDirectory[]> {
    if (!ids.length) return Promise.resolve([]);
    return this.manager.getRepository(CampusDirectory).find({ where: { id: In(ids) } });
  }

  findDirectoriesByRoles(roles: DirectoryRole[], limit: number): Promise<CampusDirectory[]> {
    if (!roles.length) return Promise.resolve([]);
    return this.manager.getRepository(CampusDirectory).find({ where: { role: In(roles) }, take: limit });
  }

  /** Directory rows linked to an ACTIVE, non-deleted account (excluding `excludeUserId` / `excludeUserIds`), one page by full name. */
  searchActiveDirectoryMembersPage(filter: DirectoryMemberPageFilter): Promise<[CampusDirectory[], number]> {
    const qb = this.manager.getRepository(CampusDirectory).createQueryBuilder("d");
    const excludedIds = mergeExcludedUserIds(filter.excludeUserId, filter.excludeUserIds);
    const activeAccount = qb
      .subQuery()
      .select("1")
      .from(UserAccount, "u")
      .where("u.directoryId = d.id")
      .andWhere("u.status = :activeStatus")
      .andWhere("u.deletedAt IS NULL");
    if (excludedIds.length > 0) {
      activeAccount.andWhere("u.id NOT IN (:...excludedIds)");
    }
    qb.where(`EXISTS ${activeAccount.getQuery()}`, {
      activeStatus: AccountStatus.ACTIVE,
      ...(excludedIds.length > 0 ? { excludedIds } : {}),
    });
    if (filter.role) {
      qb.andWhere("d.role = :role", { role: filter.role });
    }
    if (filter.batch) {
      qb.andWhere("d.batch = :batch", { batch: filter.batch });
    }
    if (filter.searchPattern) {
      qb.andWhere("(LOWER(d.fullName) LIKE :q OR LOWER(d.usn) LIKE :q OR LOWER(d.collegeEmail) LIKE :q)", {
        q: filter.searchPattern,
      });
    }
    return qb
      .orderBy("d.fullName", "ASC")
      .addOrderBy("d.id", "ASC")
      .skip(filter.skip)
      .take(filter.take)
      .getManyAndCount();
  }

  /** Returns at most a user-id match and a college-email match so the caller can prefer the user id. */
  findDirectoriesForLogin(lookup: DirectoryLoginLookup): Promise<CampusDirectory[]> {
    const where: FindOptionsWhere<CampusDirectory>[] = [];
    if (lookup.userId) where.push({ userId: lookup.userId });
    if (lookup.collegeEmail) where.push({ collegeEmail: lookup.collegeEmail });
    if (!where.length) return Promise.resolve([]);
    return this.manager.getRepository(CampusDirectory).find({ where, take: DIRECTORY_LOGIN_LOOKUP_ROWS });
  }

  saveUser(row: UserAccount): Promise<UserAccount> {
    return this.manager.getRepository(UserAccount).save(row);
  }

  findUserById(id: string): Promise<UserAccount | null> {
    return this.manager.getRepository(UserAccount).findOne({ where: { id } });
  }

  findUsersByIds(ids: string[]): Promise<UserAccount[]> {
    if (!ids.length) return Promise.resolve([]);
    return this.manager.getRepository(UserAccount).find({ where: { id: In(ids) } });
  }

  findUserByDirectoryId(directoryId: string): Promise<UserAccount | null> {
    return this.manager.getRepository(UserAccount).findOne({ where: { directoryId } });
  }

  findFirstUserByDirectoryIds(directoryIds: string[]): Promise<UserAccount | null> {
    if (!directoryIds.length) return Promise.resolve(null);
    return this.manager.getRepository(UserAccount).findOne({ where: { directoryId: In(directoryIds) } });
  }

  findActiveUsersByDirectoryIdsExcept(
    directoryIds: string[],
    excludeUserId?: string,
    excludeUserIds?: string[],
  ): Promise<UserAccount[]> {
    if (!directoryIds.length) return Promise.resolve([]);
    const excludedIds = mergeExcludedUserIds(excludeUserId, excludeUserIds);
    return this.manager.getRepository(UserAccount).find({
      where: {
        directoryId: In(directoryIds),
        status: AccountStatus.ACTIVE,
        ...(excludedIds.length > 0 ? { id: Not(In(excludedIds)) } : {}),
      },
    });
  }

  findUserByLoginId(loginId: string): Promise<UserAccount | null> {
    return this.manager.getRepository(UserAccount).findOne({ where: { loginId } });
  }

  findUserByAppleSub(appleSub: string): Promise<UserAccount | null> {
    return this.manager.getRepository(UserAccount).findOne({ where: { appleSub } });
  }

  saveBatch(row: ImportBatch): Promise<ImportBatch> {
    return this.manager.getRepository(ImportBatch).save(row);
  }

  saveGlobalLogin(row: GlobalLogin): Promise<GlobalLogin> {
    return this.manager.getRepository(GlobalLogin).save(row);
  }

  findGlobalByLoginId(loginId: string): Promise<GlobalLogin | null> {
    return this.manager.getRepository(GlobalLogin).findOne({ where: { loginId } });
  }

  findGlobalByDirectory(tenantId: string, directoryId: string): Promise<GlobalLogin | null> {
    return this.manager.getRepository(GlobalLogin).findOne({ where: { tenantId, directoryId } });
  }

  /** Hard delete: `global_login` is a lookup table with no audit or soft-delete columns. */
  async removeGlobalLogin(id: string): Promise<void> {
    await this.manager.getRepository(GlobalLogin).delete(id);
  }

  saveProfile(row: UserProfile): Promise<UserProfile> {
    return this.manager.getRepository(UserProfile).save(row);
  }

  findProfileByUserId(userId: string): Promise<UserProfile | null> {
    return this.manager.getRepository(UserProfile).findOne({ where: { userId } });
  }

  findProfileByHandle(handle: string): Promise<UserProfile | null> {
    return this.manager.getRepository(UserProfile).findOne({ where: { handle } });
  }

  findProfilePhotosByUserIds(userIds: string[]): Promise<UserProfile[]> {
    if (!userIds.length) return Promise.resolve([]);
    return this.manager.getRepository(UserProfile).find({
      where: { userId: In(userIds) },
      select: ["id", "userId", "photoKey"],
    });
  }

  async findUserIdsByRoles(roles: DirectoryRole[]): Promise<string[]> {
    if (!roles.length) return [];
    const rows = await this.manager
      .getRepository(UserAccount)
      .createQueryBuilder("u")
      .innerJoin(CampusDirectory, "d", "d.id = u.directoryId")
      .where("d.role IN (:...roles)", { roles })
      .andWhere("u.deletedAt IS NULL")
      .andWhere("d.deletedAt IS NULL")
      .select("u.id", "id")
      .getRawMany<UserIdRow>();
    return rows.map((r) => r.id);
  }

  async softDeleteUserAccount(user: UserAccount): Promise<void> {
    await this.manager.getRepository(UserAccount).softRemove(user);
  }

  async softDeleteProfile(profile: UserProfile): Promise<void> {
    await this.manager.getRepository(UserProfile).softRemove(profile);
  }

  findUsersDueForHardDelete(cutoff: Date): Promise<UserAccount[]> {
    return this.manager
      .getRepository(UserAccount)
      .createQueryBuilder("u")
      .withDeleted()
      .where("u.deletedAt IS NOT NULL")
      .andWhere("u.deletedAt <= :cutoff", { cutoff })
      .getMany();
  }

  async hardDeleteProfileByUserId(userId: string): Promise<void> {
    await this.manager
      .getRepository(UserProfile)
      .createQueryBuilder()
      .delete()
      .where("userId = :userId", { userId })
      .execute();
  }

  async hardDeleteUserAccount(userId: string): Promise<void> {
    await this.manager
      .getRepository(UserAccount)
      .createQueryBuilder()
      .delete()
      .where("id = :userId", { userId })
      .execute();
  }

  /**
   * Unlink login from the college directory without erasing the institutional row.
   * Outpass / admin records that reference this person stay intact.
   */
  async unlinkDirectoryUser(userId: string): Promise<void> {
    await this.manager
      .getRepository(CampusDirectory)
      .createQueryBuilder()
      .update(CampusDirectory)
      .set({ userId: null, status: DirectoryStatus.DISABLED })
      .where("userId = :userId", { userId })
      .execute();
  }
}
