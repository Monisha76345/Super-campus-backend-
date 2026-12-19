import {
  CHAT_TIME_LOCALE,
  DEFAULT_INITIALS,
  MEDIA_TYPE_IMAGE,
  MEDIA_TYPE_VIDEO,
  PHOTO_PLACEHOLDER_TEXT,
  THREAD_DATE_MONTH_LABELS,
  VIDEO_PLACEHOLDER_TEXT,
  VIDEO_URL_EXTENSION_PATTERN,
  VIDEO_URL_TYPE_MARKER,
} from "../constants/chat.constants";

export function getInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return DEFAULT_INITIALS;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatThreadDate(date: Date | null | undefined): string | null {
  if (!date) return null;
  const d = new Date(date);
  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (isSameDay) {
    return d.toLocaleTimeString(CHAT_TIME_LOCALE, { hour: "numeric", minute: "2-digit", hour12: true });
  }

  return `${THREAD_DATE_MONTH_LABELS[d.getMonth()]} ${d.getDate()}`;
}

export function formatMessageTime(date: Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  return d.toLocaleTimeString(CHAT_TIME_LOCALE, { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
}

export function toIsoStringOrNull(date: Date | null | undefined): string | null {
  return date ? new Date(date).toISOString() : null;
}

export function getAttachmentPlaceholderText(mediaType?: string): string {
  return mediaType === MEDIA_TYPE_VIDEO ? VIDEO_PLACEHOLDER_TEXT : PHOTO_PLACEHOLDER_TEXT;
}

export function resolveMediaType(mediaUrl?: string, mediaType?: string): string | null {
  if (mediaType) return mediaType;
  if (!mediaUrl) return null;
  const isVideo = VIDEO_URL_EXTENSION_PATTERN.test(mediaUrl) || mediaUrl.includes(VIDEO_URL_TYPE_MARKER);
  return isVideo ? MEDIA_TYPE_VIDEO : MEDIA_TYPE_IMAGE;
}
