import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { getAuditContext } from "src/core/audit/audit-context";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { ChatService } from "src/modules/chat/service/chat.service";
import { ModerationTargetType } from "src/modules/moderation/entity/enums/moderation-target-type.enum";
import { ModerationPolicyService } from "src/modules/moderation/service/moderation-policy.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { UserDirectoryService } from "src/modules/user/service/user-directory.service";
import {
  STORY_DELETE_FORBIDDEN_MESSAGE,
  STORY_FEED_MAX_ROWS,
  STORY_LIKE_NOTIFICATION_TITLE,
  STORY_NOT_FOUND_MESSAGE,
  STORY_NOTIFICATION_SCREEN,
  STORY_OWN_LIKE_MESSAGE,
  STORY_OWN_REPLY_MESSAGE,
  STORY_VIEWERS_FORBIDDEN_MESSAGE,
  STORY_VIEWERS_MAX_ROWS,
} from "../constants/community.constants";
import { CreateStoryReqDto } from "../dto/request/create-story.req.dto";
import { ReplyStoryReqDto } from "../dto/request/reply-story.req.dto";
import { CommunityStoryResDto, StoryAuthorGroupResDto } from "../dto/response/community-story.res.dto";
import { StoryLikeResDto } from "../dto/response/story-like.res.dto";
import { StoryReplyResDto } from "../dto/response/story-reply.res.dto";
import { StoryViewedResDto } from "../dto/response/story-viewed.res.dto";
import { StoryViewerResDto } from "../dto/response/story-viewer.res.dto";
import { CommunityStory } from "../entity/community-story.model";
import { CommunityStoryView } from "../entity/community-story-view.model";
import { buildAuthorDirectoryInfo, isCommunityAdmin, resolveAuthorIdentity } from "../helpers/community-author.helper";
import {
  buildStoryReplyText,
  canViewStory,
  computeStoryExpiry,
  storyReplyMediaType,
  storyReplyMediaUrl,
} from "../helpers/story.helper";
import { CommunityStoryMapper } from "../mapper/community-story.mapper";
import type { CommunityModerationTarget, StoryAuthorProfile } from "../types/community.types";
import { CommunityStoryDataService } from "./community-story-data.service";

@Injectable()
export class CommunityStoryService {
  private readonly logger = new Logger(CommunityStoryService.name);

  constructor(
    private readonly data: CommunityStoryDataService,
    private readonly tenantContext: TenantContextService,
    private readonly userDirectory: UserDirectoryService,
    private readonly chat: ChatService,
    private readonly notifications: NotificationService,
    @Inject(forwardRef(() => ModerationPolicyService)) private readonly moderation: ModerationPolicyService,
  ) {}

  async createStory(user: JwtPayload, dto: CreateStoryReqDto): Promise<CommunityStoryResDto> {
    try {
      this.logger.debug(`User ${user.sub} is creating a community story body=${JSON.stringify(redactSecrets(dto))}`);
      await this.moderation.assertContentClean([dto.caption]);
      const namespace = this.tenantContext.getTenantId();
      const author = await this.resolveStoryAuthor(namespace, user);
      const now = new Date();

      const story = CommunityStoryMapper.toNewStoryEntity(dto, {
        id: randomUUID(),
        campusId: namespace,
        authorId: user.sub,
        authorName: author.authorName,
        authorHandle: author.authorHandle,
        authorAvatar: author.authorAvatar,
        expiresAt: computeStoryExpiry(now),
      });

      const saved = await this.data.saveStory(namespace, story);
      this.logger.log(`Created community story ${saved.id} by author ${user.sub}`);
      return CommunityStoryMapper.toResponse(saved, user.sub, undefined);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.createStory userId=${user.sub}`, "Could not share the story");
    }
  }

  async listStories(user: JwtPayload): Promise<StoryAuthorGroupResDto[]> {
    try {
      this.logger.debug(`User ${user.sub} is loading active community stories`);
      const namespace = this.tenantContext.getTenantId();
      const excludedAuthorIds = await this.moderation.getExcludedUserIds(namespace, user.sub);
      const excludedStoryIds = await this.moderation.getReportedTargetIds(
        namespace,
        user.sub,
        ModerationTargetType.STORY,
      );
      const stories = await this.data.findActiveStories(namespace, user.sub, new Date(), STORY_FEED_MAX_ROWS, {
        excludedAuthorIds,
        excludedStoryIds,
      });
      const myViews = await this.data.findViewsByViewer(
        namespace,
        user.sub,
        stories.map((story) => story.id),
      );
      const myViewsByStoryId = new Map(myViews.map((view) => [view.storyId, view]));
      return CommunityStoryMapper.toAuthorGroups(stories, myViewsByStoryId, user.sub);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.listStories userId=${user.sub}`, "Could not load stories");
    }
  }

  async markViewed(user: JwtPayload, storyId: string): Promise<StoryViewedResDto> {
    try {
      this.logger.debug(`User ${user.sub} is viewing community story ${storyId}`);
      const namespace = this.tenantContext.getTenantId();
      const story = await this.requireVisibleStory(namespace, storyId, user.sub);
      await this.moderation.assertNotBlocked(namespace, user.sub, story.authorId);

      if (story.authorId !== user.sub) {
        await this.data.recordView(namespace, this.buildView(story.id, user.sub));
      }
      return { viewed: true };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.markViewed storyId=${storyId} userId=${user.sub}`, "Could not mark the story as seen");
    }
  }

  async setLike(user: JwtPayload, storyId: string, liked: boolean): Promise<StoryLikeResDto> {
    try {
      this.logger.debug(`User ${user.sub} is setting like=${liked} on community story ${storyId}`);
      const namespace = this.tenantContext.getTenantId();
      const story = await this.requireVisibleStory(namespace, storyId, user.sub);
      if (story.authorId === user.sub) {
        throw new HttpException(STORY_OWN_LIKE_MESSAGE, HttpStatus.BAD_REQUEST);
      }
      await this.moderation.assertNotBlocked(namespace, user.sub, story.authorId);

      const changed = await this.data.setLike(namespace, this.buildView(story.id, user.sub), liked);
      if (changed && liked) {
        await this.notifyStoryLiked(namespace, story, user);
      }
      return { storyId: story.id, isLikedByMe: liked };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.setLike storyId=${storyId} userId=${user.sub}`, "Could not update the like");
    }
  }

  async reply(user: JwtPayload, storyId: string, dto: ReplyStoryReqDto): Promise<StoryReplyResDto> {
    try {
      this.logger.debug(`User ${user.sub} is replying to community story ${storyId} body=${JSON.stringify(redactSecrets(dto))}`);
      await this.moderation.assertContentClean([dto.message]);
      const namespace = this.tenantContext.getTenantId();
      const story = await this.requireVisibleStory(namespace, storyId, user.sub);
      if (story.authorId === user.sub) {
        throw new HttpException(STORY_OWN_REPLY_MESSAGE, HttpStatus.BAD_REQUEST);
      }
      await this.moderation.assertNotBlocked(namespace, user.sub, story.authorId);

      const thread = await this.chat.startDirectChat(user.sub, story.authorId);
      const mediaUrl = storyReplyMediaUrl(story);
      await this.chat.sendMessage(
        user.sub,
        thread.id,
        buildStoryReplyText(dto.message),
        mediaUrl,
        mediaUrl ? storyReplyMediaType(story) : undefined,
      );
      this.logger.log(`User ${user.sub} replied to community story ${storyId} in thread ${thread.id}`);
      return { threadId: thread.id };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.reply storyId=${storyId} userId=${user.sub}`, "Could not send your reply");
    }
  }

  async listViewers(user: JwtPayload, storyId: string): Promise<StoryViewerResDto[]> {
    try {
      this.logger.debug(`User ${user.sub} is loading the viewers of community story ${storyId}`);
      const namespace = this.tenantContext.getTenantId();
      const story = await this.requireVisibleStory(namespace, storyId, user.sub);
      if (story.authorId !== user.sub) {
        throw new HttpException(STORY_VIEWERS_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }

      const views = await this.data.findViewsByStory(namespace, storyId, STORY_VIEWERS_MAX_ROWS);
      const profiles = await this.userDirectory.findUserDirectoryProfiles(
        namespace,
        views.map((view) => view.viewerId),
      );
      const profilesByUserId = new Map(profiles.map((profile) => [profile.userId, profile]));
      return views.map((view) => CommunityStoryMapper.toViewer(view, profilesByUserId.get(view.viewerId)));
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.listViewers storyId=${storyId} userId=${user.sub}`, "Could not load the story viewers");
    }
  }

  async deleteStory(user: JwtPayload, storyId: string): Promise<void> {
    try {
      this.logger.debug(`User ${user.sub} is deleting community story ${storyId}`);
      const namespace = this.tenantContext.getTenantId();
      const story = await this.data.findStoryById(namespace, storyId);
      if (!story) {
        throw new HttpException(STORY_NOT_FOUND_MESSAGE, HttpStatus.NOT_FOUND);
      }
      if (story.authorId !== user.sub && !isCommunityAdmin(user.roles)) {
        throw new HttpException(STORY_DELETE_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }

      const actorId = getAuditContext().userId ?? user.sub;
      await this.data.softDeleteStory(namespace, storyId, actorId);
      this.logger.log(`Soft deleted community story ${storyId} by ${user.sub}`);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.deleteStory storyId=${storyId} userId=${user.sub}`, "Could not delete the story");
    }
  }

  private buildView(storyId: string, viewerId: string): CommunityStoryView {
    const view = new CommunityStoryView();
    view.id = randomUUID();
    view.storyId = storyId;
    view.viewerId = viewerId;
    return view;
  }

  private async requireVisibleStory(namespace: string, storyId: string, viewerId: string): Promise<CommunityStory> {
    try {
      this.logger.debug(`Loading community story ${storyId} for viewer ${viewerId} in namespace ${namespace}`);
      const story = await this.data.findStoryById(namespace, storyId);
      if (!story || !canViewStory(story, viewerId, new Date())) {
        throw new HttpException(STORY_NOT_FOUND_MESSAGE, HttpStatus.NOT_FOUND);
      }
      return story;
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.requireVisibleStory storyId=${storyId} namespace=${namespace}`, "Could not load the story");
    }
  }

  /** Best-effort: a failed lookup or push never undoes the like. */
  private async notifyStoryLiked(namespace: string, story: CommunityStory, user: JwtPayload): Promise<void> {
    try {
      this.logger.debug(`Notifying author ${story.authorId} that ${user.sub} liked story ${story.id}`);
      const liker = await this.resolveStoryAuthor(namespace, user);
      await this.notifications.notify({
        userIds: [story.authorId],
        category: NotificationCategory.CAMPUS,
        type: NotificationType.STORY_LIKED,
        title: STORY_LIKE_NOTIFICATION_TITLE,
        body: `${liker.authorName} liked your story`,
        actorId: user.sub,
        data: { screen: STORY_NOTIFICATION_SCREEN, storyId: story.id },
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Story like notification for story ${story.id} failed; the like is still saved: ${reason}`);
    }
  }

  /** Falls back to the email-based name when the directory lookup fails, so a story can still be shared. */
  private async resolveStoryAuthor(namespace: string, user: JwtPayload): Promise<StoryAuthorProfile> {
    try {
      this.logger.debug(`Resolving story author profile for user ${user.sub} in namespace ${namespace}`);
      try {
        const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, [user.sub]);
        const account = profiles.find((profile) => profile.userId === user.sub);
        const info = account ? buildAuthorDirectoryInfo({ loginId: account.loginId, directory: account.directory }) : null;
        return { ...resolveAuthorIdentity(info, user.email), authorAvatar: account?.photoKey ?? null };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Author lookup failed for user ${user.sub}; using the email-based name instead: ${reason}`);
        return { ...resolveAuthorIdentity(null, user.email), authorAvatar: null };
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.resolveStoryAuthor userId=${user.sub}`, "Could not load the story author");
    }
  }

  async getStoryForModeration(namespace: string, storyId: string): Promise<CommunityModerationTarget> {
    try {
      this.logger.debug(`Loading story ${storyId} for moderation in namespace ${namespace}`);
      const story = await this.data.findStoryById(namespace, storyId);
      if (!story) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: story.authorId,
        parentTargetId: null,
        contentSnapshot: story.caption || story.mediaUrl,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.getStoryForModeration storyId=${storyId}`, "Could not inspect the story");
    }
  }

  async removeStoryForModeration(namespace: string, storyId: string, actorId: string): Promise<boolean> {
    try {
      this.logger.debug(`Moderator ${actorId} removing story ${storyId} in namespace ${namespace}`);
      const story = await this.data.findStoryById(namespace, storyId);
      if (!story) return false;
      await this.data.softDeleteStory(namespace, storyId, actorId);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryService.removeStoryForModeration storyId=${storyId}`, "Could not remove the story");
    }
  }
}
