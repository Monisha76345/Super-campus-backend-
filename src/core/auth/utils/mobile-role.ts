import { HttpException, HttpStatus } from "@nestjs/common";
import { ROLES } from "../../common/constants/roles";
import { AUTH_MESSAGES } from "../constants/auth.constants";
import { MobileRole } from "../types/auth.types";

export type { MobileRole } from "../types/auth.types";

/** Maps a token role to the role name the mobile app stores on the session. */
export function toMobileRole(role: string): MobileRole {
  switch (role) {
    case ROLES.STUDENT:
      return "student";
    case ROLES.FACULTY:
      return "faculty";
    case ROLES.WARDEN:
      return "warden";
    case ROLES.SUPER_ADMIN:
    case ROLES.CAMPUS_ADMIN:
      return "superadmin";
    case ROLES.ALUMNI:
      return "alumni";
    default:
      throw new HttpException(AUTH_MESSAGES.UNSUPPORTED_ACCOUNT_ROLE, HttpStatus.UNAUTHORIZED);
  }
}
