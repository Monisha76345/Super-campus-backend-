import { Injectable, Logger } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { DbClientService } from "src/core/database/db-client.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { DeviceToken } from "../entity/device-token.model";
import { AppNotification } from "../entity/notification.model";
import { NotificationPreference } from "../entity/notification-preference.model";
import { NotificationRepository } from "../repository/notification.repository";

@Injectable()
export class NotificationDataService {
  private readonly logger = new Logger(NotificationDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string, manager?: EntityManager): Promise<NotificationRepository> {
    try {
      this.logger.debug(`Opening notification repository for namespace ${namespace}`);
      return new NotificationRepository(manager ?? (await this.dbClient.getEntityManager(namespace)));
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.repo namespace=${namespace}`, "Could not connect to campus notifications");
    }
  }

  async softDeleteDeviceTokensForUser(namespace: string, userId: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`Soft deleting all device tokens of user ${userId} by ${actorId} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDeleteDeviceTokensForUser(userId, actorId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationDataService.softDeleteDeviceTokensForUser userId=${userId} namespace=${namespace}`,
        "Could not remove the device registrations",
      );
    }
  }

  async purgeForUser(namespace: string, userId: string, manager?: EntityManager): Promise<void> {
    try {
      this.logger.debug(`Hard deleting notification data of user ${userId} in namespace ${namespace}`);
      const repo = await this.repo(namespace, manager);
      await repo.hardDeleteDeviceTokensForUser(userId);
      await repo.hardDeletePreferencesForUser(userId);
      await repo.hardDeleteNotificationsForUser(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.purgeForUser userId=${userId} namespace=${namespace}`, "Could not remove the account notifications");
    }
  }

  async saveNotifications(namespace: string, rows: AppNotification[]): Promise<AppNotification[]> {
    try {
      this.logger.debug(`Saving ${rows.length} notification(s) in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveNotifications(rows);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.saveNotifications count=${rows.length} namespace=${namespace}`, "Could not save the notifications");
    }
  }

  async findPageByUserId(namespace: string, userId: string, window: PageWindow): Promise<[AppNotification[], number]> {
    try {
      this.logger.debug(`Loading notifications for user ${userId} skip=${window.skip} take=${window.take} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findPageByUserId(userId, window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.findPageByUserId userId=${userId} namespace=${namespace}`, "Could not load your notifications");
    }
  }

  async countUnread(namespace: string, userId: string): Promise<number> {
    try {
      this.logger.debug(`Counting unread notifications for user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).countUnread(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.countUnread userId=${userId} namespace=${namespace}`, "Could not load your unread count");
    }
  }

  async markRead(namespace: string, id: string, userId: string): Promise<AppNotification | null> {
    try {
      this.logger.debug(`Marking notification ${id} read for user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).markRead(id, userId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationDataService.markRead notificationId=${id} userId=${userId} namespace=${namespace}`,
        "Could not mark the notification as read",
      );
    }
  }

  async markAllRead(namespace: string, userId: string): Promise<number> {
    try {
      this.logger.debug(`Marking all notifications read for user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).markAllRead(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.markAllRead userId=${userId} namespace=${namespace}`, "Could not mark your notifications as read");
    }
  }

  async findDeviceTokenByToken(namespace: string, token: string): Promise<DeviceToken | null> {
    try {
      this.logger.debug(`Looking up a device token in namespace ${namespace}`);
      return await (await this.repo(namespace)).findDeviceTokenByToken(token);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.findDeviceTokenByToken namespace=${namespace}`, "Could not load the device registration");
    }
  }

  async findDeviceTokensByUserIds(namespace: string, userIds: string[]): Promise<DeviceToken[]> {
    try {
      this.logger.debug(`Loading device tokens for ${userIds.length} user(s) in namespace ${namespace}`);
      return await (await this.repo(namespace)).findDeviceTokensByUserIds(userIds);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationDataService.findDeviceTokensByUserIds count=${userIds.length} namespace=${namespace}`,
        "Could not load the device registrations",
      );
    }
  }

  async saveDeviceToken(namespace: string, row: DeviceToken): Promise<DeviceToken> {
    try {
      this.logger.debug(`Saving device token ${row.id} for user ${row.userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveDeviceToken(row);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationDataService.saveDeviceToken deviceTokenId=${row.id} userId=${row.userId} namespace=${namespace}`,
        "Could not register the device",
      );
    }
  }

  async softDeleteDeviceToken(namespace: string, token: string, userId: string): Promise<void> {
    try {
      this.logger.debug(`Soft deleting a device token for user ${userId} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDeleteDeviceToken(token, userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationDataService.softDeleteDeviceToken userId=${userId} namespace=${namespace}`, "Could not unregister the device");
    }
  }

  async findPreferenceByUserId(namespace: string, userId: string): Promise<NotificationPreference | null> {
    try {
      this.logger.debug(`Loading notification preferences for user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findPreferenceByUserId(userId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationDataService.findPreferenceByUserId userId=${userId} namespace=${namespace}`,
        "Could not load your notification preferences",
      );
    }
  }

  async findPreferencesByUserIds(namespace: string, userIds: string[]): Promise<NotificationPreference[]> {
    try {
      this.logger.debug(`Loading notification preferences for ${userIds.length} user(s) in namespace ${namespace}`);
      return await (await this.repo(namespace)).findPreferencesByUserIds(userIds);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationDataService.findPreferencesByUserIds count=${userIds.length} namespace=${namespace}`,
        "Could not load notification preferences",
      );
    }
  }

  async savePreference(namespace: string, row: NotificationPreference): Promise<NotificationPreference> {
    try {
      this.logger.debug(`Saving notification preferences ${row.id} for user ${row.userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).savePreference(row);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationDataService.savePreference preferenceId=${row.id} userId=${row.userId} namespace=${namespace}`,
        "Could not save your notification preferences",
      );
    }
  }
}
