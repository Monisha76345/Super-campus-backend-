export const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";
export const EXPO_PUSH_BATCH_SIZE = 100;
export const EXPO_ERROR_BODY_LOG_LENGTH = 300;
export const EXPO_PUSH_TOKEN_PATTERN = /ExponentPushToken\[[^\]]*\]/g;
export const REDACTED_PUSH_TOKEN = "[REDACTED]";

export const PUSH_SOUND_DEFAULT = "default";
export const PUSH_CHANNEL_ID = "campus-alerts";

export const NOTIFICATION_TITLE_MAX_LENGTH = 255;
export const INBOX_DEFAULT_LIMIT = 50;
export const INBOX_MAX_LIMIT = 100;
export const INBOX_DEFAULT_OFFSET = 0;

export const DEVICE_TOKEN_MIN_LENGTH = 10;
export const DEVICE_TOKEN_MAX_LENGTH = 512;

export const PREFERENCE_ENABLED = 1;
export const PREFERENCE_DISABLED = 0;

export const NOTIFICATION_ERROR_MESSAGES = {
  notificationNotFound: "Notification not found",
} as const;
