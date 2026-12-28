import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { ModerationReason } from "../entity/enums/moderation-reason.enum";
import { ModerationReportStatus } from "../entity/enums/moderation-report-status.enum";
import { ModerationTargetType } from "../entity/enums/moderation-target-type.enum";

export const MODERATION_TARGET_ID_MAX_LENGTH = 36;
export const MODERATION_DETAILS_MAX_LENGTH = 1000;
export const MODERATION_BLOCK_REASON_MAX_LENGTH = 255;
export const MODERATION_RESOLUTION_NOTES_MAX_LENGTH = 500;
export const MODERATION_CONTENT_SNAPSHOT_MAX_LENGTH = 2000;

export const DEFAULT_BLOCKED_USER_NAME = "Campus Member";
export const MODERATION_NOTIFICATION_SCREEN = "moderation";
export const MODERATION_REPORT_NOTIFICATION_TITLE = "New content report";

export const MODERATION_ADMIN_ROLES: DirectoryRole[] = [
  DirectoryRole.CAMPUS_ADMIN,
  DirectoryRole.SUPER_ADMIN,
];

export const MODERATION_ADMIN_ROLE_KEYS: readonly string[] = ["admin", "campus_admin", "campusadmin", "super_admin", "superadmin"];

export const OPEN_REPORT_STATUSES: readonly ModerationReportStatus[] = [
  ModerationReportStatus.PENDING,
  ModerationReportStatus.REVIEWING,
];

export const TERMINAL_REPORT_STATUSES: readonly ModerationReportStatus[] = [
  ModerationReportStatus.REVIEWING,
  ModerationReportStatus.ACTION_TAKEN,
  ModerationReportStatus.DISMISSED,
];

export const CONTENT_REMOVABLE_TARGETS: readonly ModerationTargetType[] = [
  ModerationTargetType.POST,
  ModerationTargetType.COMMENT,
  ModerationTargetType.STORY,
  ModerationTargetType.CHAT_MESSAGE,
  ModerationTargetType.CLUB,
  ModerationTargetType.EVENT,
  ModerationTargetType.OPPORTUNITY,
  ModerationTargetType.MARKETPLACE_ITEM,
  ModerationTargetType.PROJECT,
];

export const REPORT_REASON_LABELS: Record<ModerationReason, string> = {
  [ModerationReason.SPAM]: "spam",
  [ModerationReason.HARASSMENT]: "harassment",
  [ModerationReason.HATE_SPEECH]: "hate speech",
  [ModerationReason.INAPPROPRIATE_CONTENT]: "inappropriate content",
  [ModerationReason.MISINFORMATION]: "misinformation",
  [ModerationReason.SCAM]: "scam",
  [ModerationReason.PRIVACY_VIOLATION]: "privacy violation",
  [ModerationReason.OTHER]: "policy concern",
};

/**
 * Exact whole-word terms rejected proactively across UGC endpoints.
 * Normalized with word boundaries so ordinary campus terms never false-positive.
 */
export const PROHIBITED_CONTENT_TERMS: readonly string[] = [
  "fuck",
  "fucking",
  "fucker",
  "motherfucker",
  "shit",
  "bullshit",
  "bitch",
  "bitches",
  "asshole",
  "bastard",
  "dickhead",
  "cunt",
  "whore",
  "slut",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "retarded",
  "kike",
  "chink",
  "paki",
  "rape",
  "rapist",
  "pedophile",
  "porn",
  "pornhub",
  "xvideos",
  "nude",
  "nudes",
  "blowjob",
  "handjob",
  "cocksucker",
];

/** Multi-word abusive phrases matched against space-normalized lowercase text. */
export const PROHIBITED_CONTENT_PHRASES: readonly string[] = [
  "kill yourself",
  "go kill yourself",
  "kys",
  "commit suicide",
  "send nudes",
  "child porn",
];

export const REPEATED_CHAR_PATTERN = /(.)\1{2,}/g;
export const NON_ALNUM_WHITESPACE_PATTERN = /[^a-z0-9\s]/g;
export const MULTI_WHITESPACE_PATTERN = /\s+/g;

export const LEETSPEAK_CHAR_MAP: Record<string, string> = {
  "@": "a",
  "4": "a",
  "8": "b",
  "3": "e",
  "1": "i",
  "!": "i",
  "0": "o",
  "5": "s",
  "$": "s",
  "7": "t",
};

export const MODERATION_MESSAGES = {
  CANNOT_REPORT_SELF: "You cannot report your own content or account",
  ALREADY_REPORTED: "You have already reported this item and it is awaiting review",
  TARGET_NOT_FOUND: "The reported content or user was not found",
  REPORT_NOT_FOUND: "Moderation report not found",
  ADMIN_ONLY: "Only campus administrators can review moderation reports",
  INVALID_RESOLUTION_STATUS: "Report resolution status must be REVIEWING, ACTION_TAKEN, or DISMISSED",
  USER_CONTENT_CANNOT_REMOVE: "Cannot remove content for a USER target; suspend the user instead",
  CANNOT_SUSPEND_SELF: "You cannot suspend your own account",
  CANNOT_BLOCK_SELF: "You cannot block yourself",
  BLOCK_TARGET_NOT_FOUND: "The user you are trying to block was not found",
  BLOCK_NOT_FOUND: "This user is not currently blocked",
  CONTENT_FILTER_REJECTED: "Your submission contains inappropriate or abusive language that violates campus community guidelines",
  INTERACTION_BLOCKED: "You cannot interact with a user you have blocked or who has blocked you",
} as const;

export const MODERATION_API_DOCS = {
  VALIDATION_FAILED: "The request body or query parameters failed validation",
  REPORT_NOT_FOUND: "No moderation report exists with this ID",
  TARGET_NOT_FOUND: "The reported content or user does not exist",
  USER_NOT_FOUND: "The user does not exist on this campus",
  ADMIN_FORBIDDEN: "The caller is not a campus administrator",
  CONFLICT_REPORT: "The caller already has an open report on this target",
  SERVER_ERROR: "Unexpected server error",
} as const;
