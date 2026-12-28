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

export interface OAuthProviderConfig {
  google: {
    clientIds: string[];
    allowedDomains: string[];
  };
  apple: {
    clientIds: string[];
  };
}

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  fullName: string | null;
}

export interface VerifiedAppleIdentity {
  sub: string;
  email: string | null;
  emailVerified: boolean;
}
