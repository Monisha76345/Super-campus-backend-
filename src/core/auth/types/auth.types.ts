import { LOCAL_ROLES } from "../constants/auth.constants";

export type LocalRole = (typeof LOCAL_ROLES)[number];

export type MobileRole = "student" | "faculty" | "warden" | "superadmin" | "alumni";

export type RawJwtPayload = {
  sub?: string;
  email?: string;
  roles?: string[];
  tenantId?: string;
  hostelite?: boolean;
};
