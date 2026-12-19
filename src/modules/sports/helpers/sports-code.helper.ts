import { randomBytes } from "crypto";
import {
  INVITE_CODE_PREFIX_LENGTH,
  INVITE_CODE_SUFFIX_MIN,
  INVITE_CODE_SUFFIX_RANGE,
  PLAYER_QR_TOKEN_BYTES,
  PLAYER_QR_TOKEN_PREFIX,
} from "../constants/sports.constants";

export function generatePlayerQrToken(): string {
  return `${PLAYER_QR_TOKEN_PREFIX}${randomBytes(PLAYER_QR_TOKEN_BYTES).toString("hex")}`;
}

/** e.g. BADM-4921 */
export function generateInviteCode(sportType: string): string {
  const sportPrefix = sportType.slice(0, INVITE_CODE_PREFIX_LENGTH).toUpperCase();
  const randomSuffix = Math.floor(INVITE_CODE_SUFFIX_MIN + Math.random() * INVITE_CODE_SUFFIX_RANGE);
  return `${sportPrefix}-${randomSuffix}`;
}
