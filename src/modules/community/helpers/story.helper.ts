import {
  CHAT_MEDIA_URL_MAX_LENGTH,
  MS_PER_HOUR,
  STORY_LIFETIME_HOURS,
  STORY_REPLY_PREFIX,
} from "../constants/community.constants";
import { CommunityStory } from "../entity/community-story.model";
import { PostVisibility } from "../entity/enums/post-visibility.enum";
import { StoryMediaType } from "../entity/enums/story-media-type.enum";

export function computeStoryExpiry(postedAt: Date): Date {
  return new Date(postedAt.getTime() + STORY_LIFETIME_HOURS * MS_PER_HOUR);
}

export function isStoryActive(expiresAt: Date, now: Date): boolean {
  return new Date(expiresAt).getTime() > now.getTime();
}

/** Active, and either shared beyond "Only me" or owned by the viewer. */
export function canViewStory(story: CommunityStory, viewerId: string, now: Date): boolean {
  if (!isStoryActive(story.expiresAt, now)) return false;
  return story.visibility !== PostVisibility.ONLY_ME || story.authorId === viewerId;
}

export function buildStoryReplyText(message: string): string {
  return `${STORY_REPLY_PREFIX}${message.trim()}`;
}

/** Chat media attachment for a story reply, or undefined when the URL does not fit the chat column. */
export function storyReplyMediaUrl(story: CommunityStory): string | undefined {
  return story.mediaUrl.length <= CHAT_MEDIA_URL_MAX_LENGTH ? story.mediaUrl : undefined;
}

export function storyReplyMediaType(story: CommunityStory): string {
  return story.mediaType === StoryMediaType.VIDEO ? StoryMediaType.VIDEO : StoryMediaType.IMAGE;
}
