import { DEFAULT_AUTHOR_NAME } from "../constants/community.constants";
import { CreateStoryReqDto } from "../dto/request/create-story.req.dto";
import { CommunityStoryResDto, StoryAuthorGroupResDto } from "../dto/response/community-story.res.dto";
import { StoryViewerResDto } from "../dto/response/story-viewer.res.dto";
import { CommunityStory } from "../entity/community-story.model";
import { CommunityStoryView } from "../entity/community-story-view.model";
import { PostVisibility } from "../entity/enums/post-visibility.enum";
import { buildAuthorDirectoryInfo, formatUsnStyleName } from "../helpers/community-author.helper";
import type { NewStoryInput } from "../types/community.types";
import type { UserDirectoryProfile } from "src/modules/user/types/user-directory.types";

function toIso(value: Date | string | null | undefined): string {
  return value ? new Date(value).toISOString() : new Date().toISOString();
}

export class CommunityStoryMapper {
  static toNewStoryEntity(dto: CreateStoryReqDto, input: NewStoryInput): CommunityStory {
    const story = new CommunityStory();
    story.id = input.id;
    story.campusId = input.campusId;
    story.authorId = input.authorId;
    story.authorName = input.authorName;
    story.authorHandle = input.authorHandle;
    story.authorAvatar = input.authorAvatar;
    story.mediaUrl = dto.mediaUrl.trim();
    story.mediaType = dto.mediaType;
    story.caption = dto.caption?.trim() ? dto.caption.trim() : null;
    story.visibility = dto.visibility || PostVisibility.CAMPUS;
    story.expiresAt = input.expiresAt;
    story.viewCount = 0;
    story.likeCount = 0;
    story.createdBy = input.authorId;
    story.updatedBy = input.authorId;
    return story;
  }

  /** `myView` is the caller's view row for this story, if they have seen it. */
  static toResponse(story: CommunityStory, currentUserId: string, myView: CommunityStoryView | undefined): CommunityStoryResDto {
    const isMine = story.authorId === currentUserId;
    return {
      id: story.id,
      authorId: story.authorId,
      authorName: formatUsnStyleName(story.authorName) ?? story.authorName,
      authorHandle: story.authorHandle,
      authorAvatar: story.authorAvatar,
      mediaUrl: story.mediaUrl,
      mediaType: story.mediaType,
      caption: story.caption,
      visibility: story.visibility,
      viewCount: isMine ? story.viewCount : null,
      likeCount: isMine ? story.likeCount ?? 0 : null,
      isViewedByMe: isMine || Boolean(myView),
      isLikedByMe: Boolean(myView?.likedAt),
      isMine,
      createdAt: toIso(story.createdAt),
      expiresAt: toIso(story.expiresAt),
    };
  }

  /** Groups stories per author: the caller's own group first, then authors with unseen stories, newest activity first. */
  static toAuthorGroups(
    stories: CommunityStory[],
    myViewsByStoryId: Map<string, CommunityStoryView>,
    currentUserId: string,
  ): StoryAuthorGroupResDto[] {
    const groupsByAuthor = new Map<string, StoryAuthorGroupResDto>();

    for (const story of stories) {
      const item = CommunityStoryMapper.toResponse(story, currentUserId, myViewsByStoryId.get(story.id));
      const group = groupsByAuthor.get(story.authorId);
      if (group) {
        group.stories.push(item);
        group.hasUnseen = group.hasUnseen || !item.isViewedByMe;
        if (item.createdAt > group.latestCreatedAt) group.latestCreatedAt = item.createdAt;
        continue;
      }
      groupsByAuthor.set(story.authorId, {
        authorId: item.authorId,
        authorName: item.authorName,
        authorHandle: item.authorHandle,
        authorAvatar: item.authorAvatar,
        isMine: item.isMine,
        hasUnseen: !item.isViewedByMe,
        latestCreatedAt: item.createdAt,
        stories: [item],
      });
    }

    const groups = Array.from(groupsByAuthor.values());
    for (const group of groups) {
      group.stories.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    return groups.sort((a, b) => {
      if (a.isMine !== b.isMine) return a.isMine ? -1 : 1;
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      return b.latestCreatedAt.localeCompare(a.latestCreatedAt);
    });
  }

  static toViewer(view: CommunityStoryView, profile: UserDirectoryProfile | undefined): StoryViewerResDto {
    const info = profile ? buildAuthorDirectoryInfo({ loginId: profile.loginId, directory: profile.directory }) : null;
    return {
      userId: view.viewerId,
      name: info?.fullName ?? DEFAULT_AUTHOR_NAME,
      handle: info?.loginId ? `@${info.loginId.split("@")[0]}` : null,
      photoKey: profile?.photoKey ?? null,
      viewedAt: toIso(view.viewedAt),
      hasLiked: Boolean(view.likedAt),
    };
  }
}
