import { SECRET_FIELD_NAMES } from "../constants/secret-fields";

const REDACTED = "[REDACTED]";

export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const result: Record<string, unknown> = {};
  for (const [key, fieldValue] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SECRET_FIELD_NAMES.has(key.toLowerCase()) ? REDACTED : redactSecrets(fieldValue);
  }
  return result;
}
