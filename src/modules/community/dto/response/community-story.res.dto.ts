import { PostVisibility } from "../../entity/enums/post-visibility.enum";
import { StoryMediaType } from "../../entity/enums/story-media-type.enum";

export class CommunityStoryResDto {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  /** Profile photo storage key of the author, or null. */
  authorAvatar: string | null;
  mediaUrl: string;
  mediaType: StoryMediaType;
  caption: string | null;
  visibility: PostVisibility;
  /** Only sent to the author; null for everyone else. */
  viewCount: number | null;
  /** Only sent to the author; null for everyone else. */
  likeCount: number | null;
  isViewedByMe: boolean;
  isLikedByMe: boolean;
  isMine: boolean;
  createdAt: string;
  expiresAt: string;
}

export class StoryAuthorGroupResDto {
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  authorAvatar: string | null;
  isMine: boolean;
  hasUnseen: boolean;
  latestCreatedAt: string;
  /** Oldest first, the order they play in. */
  stories: CommunityStoryResDto[];
}
