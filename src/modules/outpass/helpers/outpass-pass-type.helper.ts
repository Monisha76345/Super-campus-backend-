import { OUTPASS_CURFEW_HOUR } from "../constants/outpass.constants";
import { PassType } from "../entity/enums/pass-type.enum";

export function isSameCalendarDay(first: Date, second: Date): boolean {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

export function isPastCurfew(time: Date): boolean {
  const hour = time.getHours();
  return hour > OUTPASS_CURFEW_HOUR || (hour === OUTPASS_CURFEW_HOUR && time.getMinutes() > 0);
}

/** A return on another day or after curfew is always a LEAVE, whatever the student requested. */
export function resolvePassType(requested: PassType | undefined, departure: Date, returnTime: Date): PassType {
  if (!isSameCalendarDay(departure, returnTime) || isPastCurfew(returnTime)) {
    return PassType.LEAVE;
  }
  return requested ?? PassType.OUTPASS;
}
