import { ChangePayRecord } from "../types/food.types";

export function isChangePayRecord(value: unknown): value is ChangePayRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asChangePayRecord(value: unknown): ChangePayRecord {
  return isChangePayRecord(value) ? value : {};
}

export function readString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Keeps an explicit `null` because the app treats these fields as nullable. */
export function readNullableString(value: unknown): string | null | undefined {
  return value === null ? null : readString(value);
}

export function readNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function readBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function readArray(value: unknown): unknown[] | undefined {
  return Array.isArray(value) ? value : undefined;
}

export function readBooleanRecord(value: unknown): Record<string, boolean> | undefined {
  if (!isChangePayRecord(value)) {
    return undefined;
  }
  const flags: Record<string, boolean> = {};
  for (const [key, flag] of Object.entries(value)) {
    if (typeof flag === "boolean") {
      flags[key] = flag;
    }
  }
  return flags;
}
