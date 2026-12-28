export const ALL_FACILITIES = "ALL";

export const SPORTS_ADMIN_ROLES = ["ADMIN", "CAMPUS_ADMIN", "SUPER_ADMIN"];
export const SPORTS_ADMIN_ONLY_MESSAGE =
  "Access denied: Only campus administrators can manage facility timings or call off sports courts.";

export const DEFAULT_SLOT_DURATION_MINUTES = 60;
export const DEFAULT_MAX_PLAYERS = 4;
export const DEFAULT_OPENING_TIME = "06:00:00";
export const DEFAULT_CLOSING_TIME = "22:00:00";

export const CALL_OFF_DEFAULT_START_TIME = "00:00:00";
export const CALL_OFF_DEFAULT_END_TIME = "23:59:59";

/** A closure starting at midnight and ending at or after this time blocks the whole day. */
export const FULL_DAY_CLOSURE_START = "00:00";
export const FULL_DAY_CLOSURE_END_THRESHOLD = "22:00";

export const FULL_DAY_CLOSURE_DEFAULT_REASON = "Court bookings called off by administration";
export const SLOT_CLOSURE_DEFAULT_REASON = "Time slot blocked by administration";
export const BOOKING_CLOSURE_DEFAULT_REASON = "No bookings permitted.";

/** Bookings are allowed for today (0) and tomorrow (1) only. */
export const MAX_ADVANCE_BOOKING_DAYS = 1;
export const MAX_ACTIVE_FUTURE_BOOKINGS = 3;

export const MINUTES_PER_HOUR = 60;
export const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;
export const HOUR_MINUTE_LENGTH = 5;

export const PLAYER_QR_TOKEN_PREFIX = "sp_pass_";
export const PLAYER_QR_TOKEN_BYTES = 16;

export const INVITE_CODE_PREFIX_LENGTH = 4;
export const INVITE_CODE_SUFFIX_MIN = 1000;
export const INVITE_CODE_SUFFIX_RANGE = 9000;

export const DEFAULT_HOST_NAME = "Student Host";
export const DEFAULT_TEAMMATE_NAME = "Teammate";
export const DEFAULT_JOINED_PLAYER_NAME = "Campus Teammate";
export const DEFAULT_CANCELLATION_REASON = "Cancelled by student";

export const FALLBACK_FACILITY_NAME = "Campus Court";
export const FALLBACK_SPORT_TYPE = "SPORTS";
export const FALLBACK_VENUE_TYPE = "INDOOR";
export const FALLBACK_FACILITY_LOCATION = "Campus Sports Area";

export const SPORTS_NOTIFICATION_SCREEN = "sports";
export const BOOKING_NOT_FOUND_MESSAGE = "Booking not found";

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MIN_BOOKING_PLAYERS = 2;
export const MAX_BOOKING_PLAYERS = 22;
export const BOOKING_NOTES_MAX_LENGTH = 500;
export const CANCELLATION_REASON_MAX_LENGTH = 255;
export const MIN_SLOT_DURATION_MINUTES = 15;
export const MAX_SLOT_DURATION_MINUTES = 240;
