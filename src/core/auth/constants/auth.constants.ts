export const LOCAL_ROLES = ["student", "faculty", "warden", "alumni", "superadmin"] as const;

export const LOCAL_JWT_ROLE = {
  student: "STUDENT",
  faculty: "FACULTY",
  warden: "WARDEN",
  alumni: "ALUMNI",
  superadmin: "SUPER_ADMIN",
} as const;

export const LOCAL_ADMIN_ROLE_ALIASES: readonly string[] = ["campus_admin", "super_admin", "admin"];

export const LOCAL_SUPERADMIN_ROLE = "superadmin";

export const PRODUCTION_NODE_ENV = "production";

export const DEFAULT_THEME = "dark";

export const AUTH_CONFIG_KEYS = {
  NODE_ENV: "NODE_ENV",
  DEFAULT_TENANT_ID: "DEFAULT_TENANT_ID",
  DEFAULT_CAMPUS_NAME: "DEFAULT_CAMPUS_NAME",
  LOCAL_LOGIN_EMAIL: "LOCAL_LOGIN_EMAIL",
  LOCAL_LOGIN_PASSWORD: "LOCAL_LOGIN_PASSWORD",
  LOCAL_LOGIN_ROLE: "LOCAL_LOGIN_ROLE",
  LOCAL_LOGIN_USER_ID: "LOCAL_LOGIN_USER_ID",
  LOCAL_LOGIN_FULL_NAME: "LOCAL_LOGIN_FULL_NAME",
} as const;

export const AUTH_MESSAGES = {
  ACCOUNT_NOT_READY: "This college account is not ready. Ask the campus admin",
  AWAITING_APPROVAL: "Waiting for admin approval",
  NEEDS_MOBILE: "Submit your USN and mobile number for admin verification",
  NEEDS_OTP: "Verify the code sent to your mobile, then set a password",
  USE_USN: "Alumni sign in with USN, not the college email",
  ACCOUNT_DISABLED: "This account is disabled",
  INVALID_CREDENTIALS: "Invalid email or password",
  UNSUPPORTED_LOCAL_ROLE: "LOCAL_LOGIN_ROLE is not a supported role",
  UNSUPPORTED_ACCOUNT_ROLE: "This account role is not supported",
  MISSING_TOKEN: "Missing or invalid token. Send Authorization: Bearer <token>.",
  INVALID_TOKEN_PAYLOAD: "Invalid token payload",
  INSUFFICIENT_PERMISSIONS: "Insufficient permissions",
} as const;

export const PASSWORD_HASH_SCHEME = "scrypt";

export const PASSWORD_HASH_KEY_LENGTH = 32;

export const PASSWORD_SALT_BYTES = 16;

export const JWT_FALLBACK_SECRET = "change-me";

export const OTP_CODE_LENGTH = 6;

export const PASSWORD_MIN_LENGTH = 8;

export const MOBILE_MIN_LENGTH = 10;

export const LOGIN_ID_MIN_LENGTH = 3;
