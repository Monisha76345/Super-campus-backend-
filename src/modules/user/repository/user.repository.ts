import { EntityManager, IsNull, Not } from "typeorm";
import { CampusDirectory } from "../entity/campus-directory.model";
import { DirectoryRole } from "../entity/enums/directory-role.enum";
import { DirectoryStatus } from "../entity/enums/directory-status.enum";
import { GlobalLogin } from "../entity/global-login.model";
import { ImportBatch } from "../entity/import-batch.model";
import { UserProfile } from "../entity/profile.model";
import { UserAccount } from "../entity/user.model";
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

  findPendingAlumni(page: number, limit: number): Promise<[CampusDirectory[], number]> {
    return this.manager.getRepository(CampusDirectory).findAndCount({
      where: {
        role: DirectoryRole.ALUMNI,
        status: DirectoryStatus.PENDING,
        mobile: Not(IsNull()),
      },
      order: { updatedAt: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  saveUser(row: UserAccount): Promise<UserAccount> {
    return this.manager.getRepository(UserAccount).save(row);
  }

  findUserById(id: string): Promise<UserAccount | null> {
    return this.manager.getRepository(UserAccount).findOne({ where: { id } });
  }

  findUserByDirectoryId(directoryId: string): Promise<UserAccount | null> {
    return this.manager.getRepository(UserAccount).findOne({ where: { directoryId } });
  }

  findUserByLoginId(loginId: string): Promise<UserAccount | null> {
    return this.manager.getRepository(UserAccount).findOne({ where: { loginId } });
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

  /** Soft-delete push tokens for this user (device_token table in campus DB). */
  async softDeleteDeviceTokensForUser(userId: string): Promise<void> {
    await this.manager.query(
      `UPDATE device_token
       SET deletedAt = CURRENT_TIMESTAMP(6), deletedBy = ?
       WHERE userId = ? AND deletedAt IS NULL`,
      [userId, userId],
    );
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

  async hardDeleteDeviceTokensForUser(userId: string): Promise<void> {
    await this.manager.query(`DELETE FROM device_token WHERE userId = ?`, [userId]);
  }

  async hardDeleteNotificationPrefsForUser(userId: string): Promise<void> {
    await this.manager.query(`DELETE FROM notification_preference WHERE userId = ?`, [userId]);
  }

  async hardDeleteNotificationsForUser(userId: string): Promise<void> {
    await this.manager.query(`DELETE FROM notification WHERE userId = ?`, [userId]);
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
