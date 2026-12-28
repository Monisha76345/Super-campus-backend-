import { NotificationCategory } from "../entity/enums/notification-category.enum";
import { NotificationType } from "../entity/enums/notification-type.enum";

export interface CreateNotificationInput {
  userIds: string[];
  category: NotificationCategory;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  actorId?: string | null;
}

export type RoleNotificationInput = Omit<CreateNotificationInput, "userIds">;

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default" | null;
  badge?: number;
  channelId?: string;
}
