import {
  INDIA_COUNTRY_CODE,
  INDIA_MOBILE_WITH_CODE_MIN_DIGITS,
  LOCAL_MOBILE_DIGITS,
  MOBILE_MAX_DIGITS,
  MOBILE_MIN_DIGITS,
} from "../constants/user.constants";

/** Digits only, 10 to 15 characters. Returns null when the value is not a mobile number. */
export function normalizeMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < MOBILE_MIN_DIGITS || digits.length > MOBILE_MAX_DIGITS) {
    return null;
  }
  return digits;
}

/** E.164 form; a bare 10-digit number is treated as Indian. */
export function toE164Mobile(raw: string): string | null {
  const digits = normalizeMobile(raw);
  if (!digits) {
    return null;
  }
  if (digits.startsWith(INDIA_COUNTRY_CODE) && digits.length >= INDIA_MOBILE_WITH_CODE_MIN_DIGITS) {
    return `+${digits}`;
  }
  if (digits.length === LOCAL_MOBILE_DIGITS) {
    return `+${INDIA_COUNTRY_CODE}${digits}`;
  }
  return `+${digits}`;
}
