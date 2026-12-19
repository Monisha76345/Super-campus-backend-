import { MILLISECONDS_PER_DAY } from "../constants/sports.constants";
import { IsoDateTime } from "../types/sports.types";

/** Converts Date values to ISO strings and passes strings, null and undefined through unchanged. */
export function toIsoDateTime<T extends Date | string | null | undefined>(value: T): IsoDateTime<T> {
  return (value instanceof Date ? value.toISOString() : value) as IsoDateTime<T>;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function daysBetweenIsoDates(fromDate: string, toDate: string): number {
  const from = new Date(fromDate + "T00:00:00Z");
  const to = new Date(toDate + "T00:00:00Z");
  return Math.round((to.getTime() - from.getTime()) / MILLISECONDS_PER_DAY);
}
