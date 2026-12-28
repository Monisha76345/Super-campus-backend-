export const POST_CONTENT_MAX_LENGTH = 2000;
export const COMMENT_CONTENT_MAX_LENGTH = 1000;

export const DEFAULT_AUTHOR_NAME = "Campus Member";
export const DEFAULT_AUTHOR_ROLE = "STUDENT";

/** Matches the USN prefix of login-style names such as `1nt22ec012.kavya`. */
export const USN_PREFIX_PATTERN = /^[0-9][a-zA-Z]{2}[0-9]{2}/i;

export const COMMUNITY_ADMIN_ROLE_KEYS = ["admin", "campusadmin", "superadmin"];

export const CLUB_AUTHOR_ROLES = ["CLUB", "CLUB_LEAD", "COORDINATOR", "ADMIN"];
export const CLUB_CONTENT_TAG_PATTERN = "%club%";
export const CLUB_CONTENT_HASHTAG_PATTERN = "%#club%";

export const POST_NOT_FOUND_MESSAGE = "Post not found";
export const POST_DELETE_FORBIDDEN_MESSAGE = "You do not have permission to delete this post";

export const STORY_LIFETIME_HOURS = 24;
export const MS_PER_HOUR = 60 * 60 * 1000;
export const STORY_CAPTION_MAX_LENGTH = 500;
/** Upper bound on active stories loaded for the story row, so one request never reads an unbounded set. */
export const STORY_FEED_MAX_ROWS = 500;
export const STORY_VIEWERS_MAX_ROWS = 500;

export const STORY_NOT_FOUND_MESSAGE = "Story not found or it has expired";
export const STORY_DELETE_FORBIDDEN_MESSAGE = "You do not have permission to delete this story";
export const STORY_VIEWERS_FORBIDDEN_MESSAGE = "Only the author can see who viewed this story";
export const STORY_OWN_LIKE_MESSAGE = "You cannot like your own story";
export const STORY_OWN_REPLY_MESSAGE = "You cannot reply to your own story";

export const STORY_REPLY_MAX_LENGTH = 1000;
export const STORY_REPLY_PREFIX = "Replied to your story: ";
/** `chat_message.mediaUrl` is varchar(500); longer story URLs are sent as text only. */
export const CHAT_MEDIA_URL_MAX_LENGTH = 500;
export const STORY_LIKE_NOTIFICATION_TITLE = "New story like";
export const STORY_NOTIFICATION_SCREEN = "discover";

export const COMMUNITY_API_DOCS = {
  VALIDATION_FAILED: "The request body or query parameters failed validation",
  POST_NOT_FOUND: "The post does not exist or was deleted",
  DELETE_FORBIDDEN: "The caller is neither the post author nor a campus admin",
  STORY_NOT_FOUND: "The story does not exist, was deleted, or has expired",
  STORY_DELETE_FORBIDDEN: "The caller is neither the story author nor a campus admin",
  STORY_VIEWERS_FORBIDDEN: "The caller is not the story author",
  STORY_OWN_ACTION: "The caller is the story author, who cannot like or reply to their own story",
  INVALID_ID: "The id is not a valid UUID",
  SERVER_ERROR: "Unexpected server error",
};
