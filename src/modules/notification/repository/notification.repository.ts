import { EntityManager, In, IsNull } from "typeorm";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { DeviceToken } from "../entity/device-token.model";
import { AppNotification } from "../entity/notification.model";
import { NotificationPreference } from "../entity/notification-preference.model";

export class NotificationRepository {
  constructor(private readonly manager: EntityManager) {}

  saveNotification(row: AppNotification): Promise<AppNotification> {
    return this.manager.getRepository(AppNotification).save(row);
  }

  saveNotifications(rows: AppNotification[]): Promise<AppNotification[]> {
    return this.manager.getRepository(AppNotification).save(rows);
  }

  findPageByUserId(userId: string, window: PageWindow): Promise<[AppNotification[], number]> {
    return this.manager.getRepository(AppNotification).findAndCount({
      where: { userId },
      order: { createdAt: "DESC" },
      skip: window.skip,
      take: window.take,
    });
  }

  findByIdForUser(id: string, userId: string): Promise<AppNotification | null> {
    return this.manager.getRepository(AppNotification).findOne({ where: { id, userId } });
  }

  countUnread(userId: string): Promise<number> {
    return this.manager.getRepository(AppNotification).count({
      where: { userId, readAt: IsNull() },
    });
  }

  async markRead(id: string, userId: string): Promise<AppNotification | null> {
    const row = await this.findByIdForUser(id, userId);
    if (!row) return null;
    if (!row.readAt) {
      row.readAt = new Date();
      row.updatedBy = userId;
      return this.saveNotification(row);
    }
    return row;
  }

  async markAllRead(userId: string): Promise<number> {
    const result = await this.manager
      .getRepository(AppNotification)
      .createQueryBuilder()
      .update(AppNotification)
      .set({ readAt: () => "CURRENT_TIMESTAMP(6)", updatedBy: userId })
      .where("userId = :userId", { userId })
      .andWhere("readAt IS NULL")
      .andWhere("deletedAt IS NULL")
      .execute();
    return result.affected ?? 0;
  }

  findDeviceTokenByToken(token: string): Promise<DeviceToken | null> {
    return this.manager.getRepository(DeviceToken).findOne({
      where: { token },
      withDeleted: true,
    });
  }

  findDeviceTokensByUserIds(userIds: string[]): Promise<DeviceToken[]> {
    if (!userIds.length) return Promise.resolve([]);
    return this.manager
      .getRepository(DeviceToken)
      .createQueryBuilder("d")
      .where("d.userId IN (:...userIds)", { userIds })
      .andWhere("d.deletedAt IS NULL")
      .getMany();
  }

  saveDeviceToken(row: DeviceToken): Promise<DeviceToken> {
    return this.manager.getRepository(DeviceToken).save(row);
  }

  async softDeleteDeviceToken(token: string, userId: string): Promise<void> {
    await this.manager
      .getRepository(DeviceToken)
      .createQueryBuilder()
      .update(DeviceToken)
      .set({ deletedAt: () => "CURRENT_TIMESTAMP(6)", deletedBy: userId, updatedBy: userId })
      .where("token = :token", { token })
      .andWhere("userId = :userId", { userId })
      .andWhere("deletedAt IS NULL")
      .execute();
  }

  async softDeleteDeviceTokensForUser(userId: string, actorId: string): Promise<void> {
    await this.manager
      .getRepository(DeviceToken)
      .createQueryBuilder()
      .update(DeviceToken)
      .set({ deletedAt: () => "CURRENT_TIMESTAMP(6)", deletedBy: actorId, updatedBy: actorId })
      .where("userId = :userId", { userId })
      .andWhere("deletedAt IS NULL")
      .execute();
  }

  /** Account purge only (approved hard-delete exception): removes rows including soft-deleted ones. */
  async hardDeleteDeviceTokensForUser(userId: string): Promise<void> {
    await this.manager.getRepository(DeviceToken).delete({ userId });
  }

  /** Account purge only (approved hard-delete exception). */
  async hardDeletePreferencesForUser(userId: string): Promise<void> {
    await this.manager.getRepository(NotificationPreference).delete({ userId });
  }

  /** Account purge only (approved hard-delete exception): removes rows including soft-deleted ones. */
  async hardDeleteNotificationsForUser(userId: string): Promise<void> {
    await this.manager.getRepository(AppNotification).delete({ userId });
  }

  findPreferenceByUserId(userId: string): Promise<NotificationPreference | null> {
    return this.manager.getRepository(NotificationPreference).findOne({ where: { userId } });
  }

  findPreferencesByUserIds(userIds: string[]): Promise<NotificationPreference[]> {
    if (!userIds.length) return Promise.resolve([]);
    return this.manager.getRepository(NotificationPreference).find({ where: { userId: In(userIds) } });
  }

  savePreference(row: NotificationPreference): Promise<NotificationPreference> {
    return this.manager.getRepository(NotificationPreference).save(row);
  }
}
