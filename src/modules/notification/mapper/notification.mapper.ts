import { NotificationPreferenceResDto, NotificationResDto } from "../dto/response/notification.res.dto";
import { DeviceToken } from "../entity/device-token.model";
import { AppNotification } from "../entity/notification.model";
import { NotificationPreference } from "../entity/notification-preference.model";
import {
  NOTIFICATION_TITLE_MAX_LENGTH,
  PREFERENCE_ENABLED,
  PUSH_CHANNEL_ID,
  PUSH_SOUND_DEFAULT,
} from "../constants/notification.constants";
import { CreateNotificationInput, ExpoPushMessage } from "../types/notification.types";

export class NotificationMapper {
  static toResponse(row: AppNotification): NotificationResDto {
    return {
      id: row.id,
      category: row.category,
      type: row.type,
      title: row.title,
      body: row.body,
      data: row.data ?? null,
      actorId: row.actorId ?? null,
      isRead: !!row.readAt,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : new Date(row.createdAt).toISOString(),
    };
  }

  static toPreferenceResponse(row: NotificationPreference): NotificationPreferenceResDto {
    return {
      messagesEnabled: !!row.messagesEnabled,
      projectsEnabled: !!row.projectsEnabled,
      outpassEnabled: !!row.outpassEnabled,
      sportsEnabled: !!row.sportsEnabled,
      marketplaceEnabled: !!row.marketplaceEnabled,
      connectEnabled: !!row.connectEnabled,
      campusEnabled: !!row.campusEnabled,
    };
  }

  static defaultPreferences(): NotificationPreferenceResDto {
    return {
      messagesEnabled: true,
      projectsEnabled: true,
      outpassEnabled: true,
      sportsEnabled: true,
      marketplaceEnabled: true,
      connectEnabled: true,
      campusEnabled: true,
    };
  }

  static toNotificationEntity(id: string, userId: string, input: CreateNotificationInput): AppNotification {
    const row = new AppNotification();
    row.id = id;
    row.userId = userId;
    row.category = input.category;
    row.type = input.type;
    row.title = input.title.slice(0, NOTIFICATION_TITLE_MAX_LENGTH);
    row.body = input.body;
    row.data = input.data ?? null;
    row.actorId = input.actorId ?? null;
    row.readAt = null;
    row.createdBy = input.actorId ?? null;
    row.updatedBy = input.actorId ?? null;
    return row;
  }

  static toPushMessage(token: string, input: CreateNotificationInput): ExpoPushMessage {
    return {
      to: token,
      title: input.title,
      body: input.body,
      sound: PUSH_SOUND_DEFAULT,
      channelId: PUSH_CHANNEL_ID,
      data: {
        ...(input.data ?? {}),
        notificationType: input.type,
        category: input.category,
      },
    };
  }

  static toDefaultPreferenceEntity(id: string, userId: string): NotificationPreference {
    const row = new NotificationPreference();
    row.id = id;
    row.userId = userId;
    row.messagesEnabled = PREFERENCE_ENABLED;
    row.projectsEnabled = PREFERENCE_ENABLED;
    row.outpassEnabled = PREFERENCE_ENABLED;
    row.sportsEnabled = PREFERENCE_ENABLED;
    row.marketplaceEnabled = PREFERENCE_ENABLED;
    row.connectEnabled = PREFERENCE_ENABLED;
    row.campusEnabled = PREFERENCE_ENABLED;
    row.createdBy = userId;
    return row;
  }

  static toDeviceTokenEntity(id: string, userId: string, token: string, platform: string, lastSeenAt: Date): DeviceToken {
    const row = new DeviceToken();
    row.id = id;
    row.userId = userId;
    row.token = token;
    row.platform = platform;
    row.lastSeenAt = lastSeenAt;
    row.createdBy = userId;
    row.updatedBy = userId;
    return row;
  }
}
