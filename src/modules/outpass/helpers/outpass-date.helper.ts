export function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function toIsoStringOrNull(value: Date | string | null | undefined): string | null {
  return value ? toIsoString(value) : null;
}
