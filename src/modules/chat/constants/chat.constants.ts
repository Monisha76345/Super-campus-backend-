export const PLACEMENT_OFFICER_USER_ID = "22222222-2222-4222-8222-222222222224";
export const PLACEMENT_OFFICER_DIRECTORY_ID = "11111111-1111-4111-8111-111111111113";
export const PLACEMENT_OFFICER_EMAIL = "campus.admin@nmit.ac.in";
export const PLACEMENT_OFFICER_ALIASES: readonly string[] = ["system", "placement-officer"];
export const PLACEMENT_CELL_NAME = "Placement & Career Cell";
export const PLACEMENT_TRAINING_DEPARTMENT = "Placement & Training";
export const CAMPUS_RECRUITER_NAME = "Campus Recruiter";
export const CAMPUS_ADMIN_ROLE = "CAMPUS_ADMIN";

export const DEFAULT_MEMBER_NAME = "Member";
export const DEFAULT_CAMPUS_MEMBER_NAME = "Campus Member";
export const DEFAULT_GROUP_NAME = "Group Chat";
export const DEFAULT_GROUP_NOTIFICATION_TITLE = "Group chat";
export const DEFAULT_SENDER_NAME = "Someone";
export const DEFAULT_OWN_SENDER_NAME = "Me";
export const DEFAULT_PARTICIPANT_ROLE = "STUDENT";
export const GROUP_RECIPIENT_ROLE = "Group";
export const DEFAULT_INITIALS = "U";

export const DIRECT_CHAT_PARTICIPANT_COUNT = 2;
export const MIN_GROUP_PARTICIPANTS = 2;
export const THREAD_LAST_MESSAGE_MAX_LENGTH = 480;
export const CHAT_NOTIFICATION_BODY_MAX_LENGTH = 140;
export const DIRECTORY_SEARCH_LIMIT = 50;

export const MEDIA_TYPE_VIDEO = "VIDEO";
export const MEDIA_TYPE_IMAGE = "IMAGE";
export const VIDEO_PLACEHOLDER_TEXT = "🎥 Video";
export const PHOTO_PLACEHOLDER_TEXT = "📷 Photo";
export const VIDEO_URL_EXTENSION_PATTERN = /\.(mp4|mov|m4v|webm)/i;
export const VIDEO_URL_TYPE_MARKER = "type=video";

export const THREAD_DATE_MONTH_LABELS: readonly string[] = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sept",
  "Oct",
  "Nov",
  "Dec",
];
export const CHAT_TIME_LOCALE = "en-US";

export const CHAT_NOTIFICATION_SCREEN = "chat";

export const CHAT_ERROR_MESSAGES = {
  groupNameRequired: "Group name is required",
  groupMemberRequired: "Please select at least 1 other campus member to create a group",
  groupMembersNotFound: "One or more selected participants were not found on this campus",
  threadNotFound: "Conversation thread not found",
  notParticipant: "You are not a participant in this conversation",
  onlyGroupEditable: "Only group conversations can be edited",
  groupNameEmpty: "Group name cannot be empty",
  groupMinimumParticipants: "Groups must have at least 2 participants",
  cannotChatWithSelf: "You cannot start a chat with yourself",
  recipientNotFound: "Recipient user not found on this campus",
  messageContentRequired: "Message content or attachment is required",
} as const;
