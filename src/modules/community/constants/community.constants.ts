export const POST_CONTENT_MAX_LENGTH = 2000;
export const COMMENT_CONTENT_MAX_LENGTH = 1000;

export const FEED_DEFAULT_PAGE = 1;
export const FEED_DEFAULT_LIMIT = 20;
export const FEED_MAX_LIMIT = 50;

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

export const COMMUNITY_API_DOCS = {
  VALIDATION_FAILED: "The request body or query parameters failed validation",
  POST_NOT_FOUND: "The post does not exist or was deleted",
  DELETE_FORBIDDEN: "The caller is neither the post author nor a campus admin",
  SERVER_ERROR: "Unexpected server error",
};
