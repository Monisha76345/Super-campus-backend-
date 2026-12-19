import { UpdateNotificationPreferenceReqDto } from "../dto/request/update-preference.req.dto";
import { NotificationCategory } from "../entity/enums/notification-category.enum";
import { NotificationPreference } from "../entity/notification-preference.model";
import { PREFERENCE_DISABLED, PREFERENCE_ENABLED } from "../constants/notification.constants";

export function isCategoryEnabled(prefs: NotificationPreference | null | undefined, category: NotificationCategory): boolean {
  if (!prefs) return true;
  switch (category) {
    case NotificationCategory.MESSAGES:
      return !!prefs.messagesEnabled;
    case NotificationCategory.PROJECTS:
      return !!prefs.projectsEnabled;
    case NotificationCategory.OUTPASS:
      return !!prefs.outpassEnabled;
    case NotificationCategory.SPORTS:
      return !!prefs.sportsEnabled;
    case NotificationCategory.MARKETPLACE:
      return !!prefs.marketplaceEnabled;
    case NotificationCategory.CONNECT:
      return !!prefs.connectEnabled;
    case NotificationCategory.CAMPUS:
      return !!prefs.campusEnabled;
    default:
      return true;
  }
}

function toPreferenceFlag(enabled: boolean): number {
  return enabled ? PREFERENCE_ENABLED : PREFERENCE_DISABLED;
}

export function applyPreferenceUpdates(row: NotificationPreference, dto: UpdateNotificationPreferenceReqDto): void {
  if (dto.messagesEnabled !== undefined) row.messagesEnabled = toPreferenceFlag(dto.messagesEnabled);
  if (dto.projectsEnabled !== undefined) row.projectsEnabled = toPreferenceFlag(dto.projectsEnabled);
  if (dto.outpassEnabled !== undefined) row.outpassEnabled = toPreferenceFlag(dto.outpassEnabled);
  if (dto.sportsEnabled !== undefined) row.sportsEnabled = toPreferenceFlag(dto.sportsEnabled);
  if (dto.marketplaceEnabled !== undefined) row.marketplaceEnabled = toPreferenceFlag(dto.marketplaceEnabled);
  if (dto.connectEnabled !== undefined) row.connectEnabled = toPreferenceFlag(dto.connectEnabled);
  if (dto.campusEnabled !== undefined) row.campusEnabled = toPreferenceFlag(dto.campusEnabled);
}
