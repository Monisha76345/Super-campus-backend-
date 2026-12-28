import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { EntityManager } from "typeorm";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { UserService } from "src/modules/user/service/user.service";
import { RegisterDeviceTokenReqDto } from "../dto/request/register-device-token.req.dto";
import { UpdateNotificationPreferenceReqDto } from "../dto/request/update-preference.req.dto";
import {
  DeviceTokenAckResDto,
  MarkAllReadResDto,
  NotificationPreferenceResDto,
  NotificationResDto,
  UnreadCountResDto,
} from "../dto/response/notification.res.dto";
import { DevicePlatform } from "../entity/enums/device-platform.enum";
import { NotificationPreference } from "../entity/notification-preference.model";
import { NotificationMapper } from "../mapper/notification.mapper";
import { applyPreferenceUpdates, isCategoryEnabled } from "../helpers/notification-preference.helper";
import { NOTIFICATION_ERROR_MESSAGES } from "../constants/notification.constants";
import { CreateNotificationInput, RoleNotificationInput } from "../types/notification.types";
import { ExpoPushService } from "./expo-push.service";
import { NotificationDataService } from "./notification-data.service";
import { PaginatedResult } from "src/core/common/types/pagination.types";

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly data: NotificationDataService,
    private readonly expoPush: ExpoPushService,
    private readonly tenantContext: TenantContextService,
    @Inject(forwardRef(() => UserService)) private readonly userService: UserService,
  ) {}

  /**
   * Create inbox rows + fan-out Expo push for eligible recipients.
   * Safe to call fire-and-forget from feature services (errors are logged, not thrown to callers).
   */
  async notify(input: CreateNotificationInput): Promise<void> {
    try {
      this.logger.debug(
        `User ${input.actorId ?? "system"} is notifying ${input.userIds.length} user(s) type=${input.type} category=${input.category}`,
      );
      const uniqueIds = [...new Set(input.userIds.filter(Boolean))];
      const recipients = input.actorId
        ? uniqueIds.filter((id) => id !== input.actorId)
        : uniqueIds;
      if (!recipients.length) return;

      const namespace = this.tenantContext.getTenantId();
      const preferences = await this.data.findPreferencesByUserIds(namespace, recipients);
      const preferenceByUserId = new Map<string, NotificationPreference>();
      for (const preference of preferences) {
        if (!preferenceByUserId.has(preference.userId)) preferenceByUserId.set(preference.userId, preference);
      }
      const eligible = recipients.filter((userId) => isCategoryEnabled(preferenceByUserId.get(userId), input.category));
      if (!eligible.length) return;

      const rows = eligible.map((userId) => NotificationMapper.toNotificationEntity(randomUUID(), userId, input));
      await this.data.saveNotifications(namespace, rows);

      const tokens = await this.data.findDeviceTokensByUserIds(namespace, eligible);
      if (!tokens.length) return;

      await this.expoPush.send(tokens.map((t) => NotificationMapper.toPushMessage(t.token, input)));
    } catch (err: unknown) {
      this.logger.warn(
        `NotificationService.notify type=${input.type} failed; notifications are best-effort so the caller's action still succeeds: ${(err as Error).message}`,
      );
    }
  }

  async notifyRoles(
    roles: DirectoryRole[],
    input: RoleNotificationInput,
  ): Promise<void> {
    try {
      this.logger.debug(
        `User ${input.actorId ?? "system"} is notifying roles ${roles.join(",")} type=${input.type} category=${input.category}`,
      );
      const userIds = await this.userService.findUserIdsByRoles(this.tenantContext.getTenantId(), roles);
      await this.notify({ ...input, userIds });
    } catch (err: unknown) {
      this.logger.warn(
        `NotificationService.notifyRoles roles=${roles.join(",")} type=${input.type} failed; notifications are best-effort so the caller's action still succeeds: ${(err as Error).message}`,
      );
    }
  }

  async listInbox(userId: string, query: PaginationQueryDto): Promise<PaginatedResult<NotificationResDto>> {
    try {
      this.logger.debug(`User ${userId} is listing notifications: ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [rows, total] = await this.data.findPageByUserId(namespace, userId, toPageWindow(query));
      return paginated(rows.map(NotificationMapper.toResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationService.listInbox userId=${userId} page=${query.page} limit=${query.limit}`,
        "Could not load your notifications",
      );
    }
  }

  /** Soft-deletes every push token of `userId` (account deletion), stamping `actorId` as deleter and updater. */
  async softDeleteDeviceTokensForUser(namespace: string, userId: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`User ${actorId} is removing all device tokens of user ${userId} in namespace ${namespace}`);
      await this.data.softDeleteDeviceTokensForUser(namespace, userId, actorId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationService.softDeleteDeviceTokensForUser userId=${userId} namespace=${namespace}`,
        "Could not remove the device registrations",
      );
    }
  }

  /**
   * Account purge (approved hard-delete exception): permanently removes the user's device tokens,
   * notification preferences, and inbox rows. Pass `manager` to join the caller's transaction.
   */
  async purgeForUser(namespace: string, userId: string, manager?: EntityManager): Promise<void> {
    try {
      this.logger.debug(`Purging notification data of user ${userId} in namespace ${namespace}`);
      await this.data.purgeForUser(namespace, userId, manager);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `NotificationService.purgeForUser userId=${userId} namespace=${namespace}`,
        "Could not remove the account notifications",
      );
    }
  }

  async unreadCount(userId: string): Promise<UnreadCountResDto> {
    try {
      this.logger.debug(`User ${userId} is loading the unread notification count`);
      const namespace = this.tenantContext.getTenantId();
      const count = await this.data.countUnread(namespace, userId);
      return { count };
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationService.unreadCount userId=${userId}`, "Could not load your unread count");
    }
  }

  async markRead(userId: string, id: string): Promise<NotificationResDto> {
    try {
      this.logger.debug(`User ${userId} is marking notification ${id} as read`);
      const namespace = this.tenantContext.getTenantId();
      const row = await this.data.markRead(namespace, id, userId);
      if (!row) throw new HttpException(NOTIFICATION_ERROR_MESSAGES.notificationNotFound, HttpStatus.NOT_FOUND);
      return NotificationMapper.toResponse(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationService.markRead notificationId=${id} userId=${userId}`, "Could not mark the notification as read");
    }
  }

  async markAllRead(userId: string): Promise<MarkAllReadResDto> {
    try {
      this.logger.debug(`User ${userId} is marking all notifications as read`);
      const namespace = this.tenantContext.getTenantId();
      const updated = await this.data.markAllRead(namespace, userId);
      return { updated };
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationService.markAllRead userId=${userId}`, "Could not mark your notifications as read");
    }
  }

  async registerDeviceToken(userId: string, dto: RegisterDeviceTokenReqDto): Promise<DeviceTokenAckResDto> {
    try {
      this.logger.debug(`User ${userId} is registering a device token with body ${JSON.stringify(redactSecrets(dto))}`);
      const namespace = this.tenantContext.getTenantId();
      const token = dto.token.trim();
      const existing = await this.data.findDeviceTokenByToken(namespace, token);
      const now = new Date();

      if (existing) {
        existing.userId = userId;
        existing.platform = dto.platform || existing.platform || DevicePlatform.UNKNOWN;
        existing.lastSeenAt = now;
        existing.updatedBy = userId;
        existing.deletedAt = null;
        existing.deletedBy = null;
        await this.data.saveDeviceToken(namespace, existing);
        return { ok: true };
      }

      const row = NotificationMapper.toDeviceTokenEntity(
        randomUUID(),
        userId,
        token,
        dto.platform || DevicePlatform.UNKNOWN,
        now,
      );
      await this.data.saveDeviceToken(namespace, row);
      return { ok: true };
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationService.registerDeviceToken userId=${userId}`, "Could not register the device");
    }
  }

  async unregisterDeviceToken(userId: string, token: string): Promise<DeviceTokenAckResDto> {
    try {
      this.logger.debug(`User ${userId} is unregistering a device token`);
      const namespace = this.tenantContext.getTenantId();
      await this.data.softDeleteDeviceToken(namespace, token.trim(), userId);
      return { ok: true };
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationService.unregisterDeviceToken userId=${userId}`, "Could not unregister the device");
    }
  }

  async getPreferences(userId: string): Promise<NotificationPreferenceResDto> {
    try {
      this.logger.debug(`User ${userId} is loading notification preferences`);
      const namespace = this.tenantContext.getTenantId();
      const row = await this.data.findPreferenceByUserId(namespace, userId);
      if (!row) return NotificationMapper.defaultPreferences();
      return NotificationMapper.toPreferenceResponse(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationService.getPreferences userId=${userId}`, "Could not load your notification preferences");
    }
  }

  async updatePreferences(
    userId: string,
    dto: UpdateNotificationPreferenceReqDto,
  ): Promise<NotificationPreferenceResDto> {
    try {
      this.logger.debug(`User ${userId} is updating notification preferences with body ${JSON.stringify(redactSecrets(dto))}`);
      const namespace = this.tenantContext.getTenantId();
      const row =
        (await this.data.findPreferenceByUserId(namespace, userId)) ??
        NotificationMapper.toDefaultPreferenceEntity(randomUUID(), userId);

      applyPreferenceUpdates(row, dto);
      row.updatedBy = userId;

      const saved = await this.data.savePreference(namespace, row);
      return NotificationMapper.toPreferenceResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `NotificationService.updatePreferences userId=${userId}`, "Could not save your notification preferences");
    }
  }
}
