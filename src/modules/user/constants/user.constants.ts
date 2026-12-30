export const GLOBAL_NAMESPACE = "global";
export const ALL_TENANTS_ID = "all";
export const FALLBACK_TENANT_ID = "nmit";
export const FALLBACK_TENANT_EMAIL_DOMAIN = "nmit.ac.in";
export const FALLBACK_TENANT_EMAIL_DOMAINS: readonly string[] = ["nmit.ac.in", "nitte.edu.in"];
export const PRODUCTION_ENV = "production";

export const ACCOUNT_DELETION_GRACE_DAYS = 30;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const ACCOUNT_DELETION_REASONS = [
  "service_unavailable",
  "dont_like_app",
  "bad_experience",
  "others",
] as const;
export const ACCOUNT_DELETION_OTHER_REASON = "others";
export const DELETION_REASON_DETAIL_MAX_LENGTH = 500;

export const THEME_OPTIONS = ["dark", "light", "system"] as const;
export const DEFAULT_THEME = "dark";

export const DEFAULT_DISPLAY_NAME = "Student";

/** A login lookup by user id OR college email can match two different rows at most. */
export const DIRECTORY_LOGIN_LOOKUP_ROWS = 2;

export const ACTIVATION_OTP_PREFIX = "activate";
export const PASSWORD_RESET_OTP_PREFIX = "forgot";
export const ALUMNI_OTP_PREFIX = "alumni";
export const APPLE_LINK_OTP_PREFIX = "applelink-otp";
export const SOCIAL_PASSWORD_PLACEHOLDER_BYTES = 32;

export const MOBILE_MIN_DIGITS = 10;
export const MOBILE_MAX_DIGITS = 15;
export const LOCAL_MOBILE_DIGITS = 10;
export const INDIA_COUNTRY_CODE = "91";
export const INDIA_MOBILE_WITH_CODE_MIN_DIGITS = 12;

export const MIN_COLLEGE_PASSWORD_LENGTH = 6;
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export const PARENT_PHONE_MAX_LENGTH = 25;

export const PROFILE_LIST_FIELDS = ["education", "experience", "skills"] as const;
export const PROFILE_HANDLE_PATTERN = /^[a-z0-9_]{3,40}$/;
export const PROFILE_HANDLE_MIN_LENGTH = 3;
export const PROFILE_HANDLE_MAX_LENGTH = 40;
export const PROFILE_HANDLE_RETRY_PREFIX_LENGTH = 34;
export const PROFILE_HANDLE_RETRY_SUFFIX_LENGTH = 4;
export const PROFILE_HANDLE_FALLBACK = "campus";
export const PROFILE_NAME_MAX_LENGTH = 80;
export const PROFILE_BIO_MAX_LENGTH = 500;
export const PROFILE_TEXT_MAX_LENGTH = 120;
export const PROFILE_BATCH_MAX_LENGTH = 32;
export const PROFILE_USN_MAX_LENGTH = 64;
export const PROFILE_SKILL_MAX_LENGTH = 40;
export const GRADUATION_YEAR_MIN = 1990;
export const GRADUATION_YEAR_MAX = 2100;
export const DEGREE_PROGRAM_YEARS = 4;
export const DEFAULT_PROFILE_SCHOOL = "Campus Institute";
export const DEFAULT_PROFILE_DEPARTMENT = "Engineering";
export const DEFAULT_PROFILE_ROLE = "Student";
export const DEFAULT_RESPONSE_ROLE = "Campus Member";
export const DEFAULT_PROFILE_SKILL = "Problem Solving";

export const SCHEMA_MIGRATIONS_TABLE = "_schema_migrations";
export const MIGRATION_LOG_PREVIEW_LENGTH = 80;
/** ER_DUP_FIELDNAME, ER_DUP_KEYNAME, ER_TABLE_EXISTS_ERROR */
export const IGNORABLE_MIGRATION_ERRNOS: readonly number[] = [1060, 1061, 1050];
export const IGNORABLE_MIGRATION_ERROR_CODES: readonly string[] = [
  "ER_DUP_FIELDNAME",
  "ER_DUP_KEYNAME",
  "ER_TABLE_EXISTS_ERROR",
];

export const USER_MESSAGES = {
  ACCOUNT_DISABLED: "This account is disabled",
  ACCOUNT_NOT_FOUND: "Account not found",
  USER_ACCOUNT_NOT_FOUND: "User account not found",
  INVALID_CODE: "Invalid or expired code",
  ACTIVATION_EXPIRED: "This activation link has expired",
  PASSWORD_RESET_EXPIRED: "This password reset link has expired",
  ALREADY_ACTIVE: "This account is already active. Sign in with your password",
  LOGIN_TAKEN: "This email is already registered to another campus",
  NOT_ALUMNI: "This USN is not an alumni record",
  NOT_ALUMNI_CONTACT_ADMIN: "This USN is not an alumni record. Contact the campus admin",
  USN_NOT_FOUND: "This USN is not on the campus list",
  COLLEGE_PASSWORD_REQUIRED: "College password is required",
  INVALID_MOBILE: "Enter a valid mobile number",
  PROFILE_ITEM_NOT_FOUND: "That item is not on your profile",
  IMPORT_ROW_FAILED: "This row could not be saved",
  DIRECTORY_EMAIL_NOT_FOUND: "This college email is not registered on the campus list",
  ALUMNI_NOT_APPROVED: "Alumni accounts must complete USN verification first",
  APPLE_LINK_EXPIRED: "Your Apple sign-in link session expired. Please tap Apple Sign-In again",
  APPLE_ALREADY_LINKED: "This Apple ID is already linked to another campus account",
  COLLEGE_ACCOUNT_ALREADY_HAS_APPLE: "This campus account is already linked to a different Apple ID",
  SOCIAL_EMAIL_DOMAIN_RESTRICTED: "Only @nmit.ac.in and @nitte.edu.in college emails are allowed",
} as const;
