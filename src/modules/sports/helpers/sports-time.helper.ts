import { HOUR_MINUTE_LENGTH, MINUTES_PER_HOUR } from "../constants/sports.constants";

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

/** "18:00" -> "18:00:00"; any other length is returned unchanged. */
export function normalizeTime(time: string): string {
  return time.length === HOUR_MINUTE_LENGTH ? `${time}:00` : time;
}

export function toHourMinuteKey(time: string): string {
  return time.slice(0, HOUR_MINUTE_LENGTH);
}

export function formatMinutesAsTime(totalMinutes: number): string {
  return `${padTwo(Math.floor(totalMinutes / MINUTES_PER_HOUR))}:${padTwo(totalMinutes % MINUTES_PER_HOUR)}:00`;
}

export function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * MINUTES_PER_HOUR + (minutes || 0);
}

export function addMinutesToTime(time: string, minutesToAdd: number): string {
  const [hours, minutes] = time.split(":").map(Number);
  return formatMinutesAsTime(hours * MINUTES_PER_HOUR + minutes + minutesToAdd);
}

export function getCurrentHourMinute(now: Date): string {
  return `${padTwo(now.getHours())}:${padTwo(now.getMinutes())}`;
}
