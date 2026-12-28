import { EXPO_PUSH_TOKEN_PATTERN, REDACTED_PUSH_TOKEN } from "../constants/notification.constants";

export function chunkItems<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export function redactPushTokens(text: string): string {
  return text.replace(EXPO_PUSH_TOKEN_PATTERN, REDACTED_PUSH_TOKEN);
}
