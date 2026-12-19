import { Logger } from "@nestjs/common";
import type { SplitFullName } from "../types/user.types";
import {
  GRADUATION_YEAR_MAX,
  GRADUATION_YEAR_MIN,
  PROFILE_HANDLE_FALLBACK,
  PROFILE_HANDLE_MAX_LENGTH,
  PROFILE_HANDLE_MIN_LENGTH,
} from "../constants/user.constants";

export function normalizeHandle(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
}

export function handleFromEmail(email: string): string {
  const local = email.split("@")[0] ?? PROFILE_HANDLE_FALLBACK;
  const handle = local.toLowerCase().replace(/[^a-z0-9_]/g, "_");
  return handle.length >= PROFILE_HANDLE_MIN_LENGTH
    ? handle.slice(0, PROFILE_HANDLE_MAX_LENGTH)
    : `${handle}_${PROFILE_HANDLE_FALLBACK}`.slice(0, PROFILE_HANDLE_MAX_LENGTH);
}

export function yearFromBatch(batch: string | null): number | null {
  const match = batch?.match(/\d{4}/);
  if (!match) {
    return null;
  }
  const year = Number(match[0]);
  return year >= GRADUATION_YEAR_MIN && year <= GRADUATION_YEAR_MAX ? year : null;
}

export function cleanText(value: string): string | null {
  const next = value.trim();
  return next.length ? next : null;
}

/** JSON columns may come back as arrays or as serialized strings depending on the driver. */
export function parseProfileList<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return [...value] as T[];
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      Logger.warn("Profile list column holds invalid JSON; treating it as an empty list", "ProfileHelper");
      return [];
    }
  }
  return [];
}

export function joinFullName(firstName: string | null | undefined, lastName: string | null | undefined): string {
  return [firstName, lastName].filter(Boolean).join(" ").trim();
}

export function splitFullName(fullName: string | null | undefined): SplitFullName {
  const [first, ...rest] = (fullName || "").trim().split(/\s+/);
  return { first, rest };
}
