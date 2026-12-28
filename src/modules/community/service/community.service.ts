import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { getAuditContext } from "src/core/audit/audit-context";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PaginatedResult } from "src/core/common/types/pagination.types";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { ConnectService } from "src/modules/connect/service/connect.service";
import { ModerationTargetType } from "src/modules/moderation/entity/enums/moderation-target-type.enum";
import { ModerationPolicyService } from "src/modules/moderation/service/moderation-policy.service";
import { UserDirectoryService } from "src/modules/user/service/user-directory.service";
import { POST_DELETE_FORBIDDEN_MESSAGE, POST_NOT_FOUND_MESSAGE } from "../constants/community.constants";
import { AddCommentDto } from "../dto/request/add-comment.req.dto";
import { CreatePostDto } from "../dto/request/create-post.req.dto";
import { PostQueryDto } from "../dto/request/post-query.req.dto";
import {
  CommunityPostResDto,
  MySubmissionsResDto,
} from "../dto/response/community-post.res.dto";
import { PostLikeResDto } from "../dto/response/post-like.res.dto";
import { CommunityPost } from "../entity/community-post.model";
import { CommunityFeedTab } from "../entity/enums/community-feed-tab.enum";
import { PostStatus } from "../entity/enums/post-status.enum";
import {
  buildAuthorDirectoryInfo,
  isCommunityAdmin,
  resolveAuthorIdentity,
  resolveAuthorRole,
  resolveCommentAuthorName,
} from "../helpers/community-author.helper";
import { CommunityMapper } from "../mapper/community.mapper";
import type {
  AuthorDirectoryInfo,
  CommunityFeedFilter,
  CommunityModerationTarget,
} from "../types/community.types";
import { CommunityDataService } from "./community-data.service";

@Injectable()
export class CommunityService {
  private readonly logger = new Logger(CommunityService.name);

  constructor(
    private readonly data: CommunityDataService,
    private readonly tenantContext: TenantContextService,
    private readonly connect: ConnectService,
    private readonly userDirectory: UserDirectoryService,
    @Inject(forwardRef(() => ModerationPolicyService)) private readonly moderation: ModerationPolicyService,
  ) {}

  async createPost(user: JwtPayload, dto: CreatePostDto): Promise<CommunityPostResDto> {
    try {
      this.logger.debug(`User ${user.sub} is creating a community post body=${JSON.stringify(redactSecrets(dto))}`);
      await this.moderation.assertContentClean([dto.content]);
      const namespace = this.tenantContext.getTenantId();

      let authorInfo: AuthorDirectoryInfo | null = null;
      try {
        authorInfo = await this.findAuthorDirectoryInfo(namespace, user.sub);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Author lookup failed for user ${user.sub}; using the email-based name instead: ${reason}`);
      }
      const { authorName, authorHandle } = resolveAuthorIdentity(authorInfo, user.email);

      const post = CommunityMapper.toNewPostEntity(dto, {
        id: randomUUID(),
        campusId: namespace,
        authorId: user.sub,
        authorName,
        authorRole: resolveAuthorRole(user.roles),
        authorHandle,
      });

      const saved = await this.data.savePost(namespace, post);
      this.logger.log(`Created community post ${saved.id} by author ${user.sub}`);
      return CommunityMapper.toResponse(saved, user.sub);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.createPost userId=${user.sub}`, "Could not create the post");
    }
  }

  async getFeed(user: JwtPayload, query: PostQueryDto): Promise<PaginatedResult<CommunityPostResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is loading the community feed query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const filter = await this.buildFeedFilter(query.tab, user.sub);
      const excludedAuthorIds = await this.moderation.getExcludedUserIds(namespace, user.sub);
      const excludedPostIds = await this.moderation.getReportedTargetIds(
        namespace,
        user.sub,
        ModerationTargetType.POST,
      );
      const excludedCommentIds = await this.moderation.getReportedTargetIds(
        namespace,
        user.sub,
        ModerationTargetType.COMMENT,
      );
      if (excludedAuthorIds.length) {
        filter.excludedAuthorIds = excludedAuthorIds;
      }
      if (excludedPostIds.length) {
        filter.excludedPostIds = excludedPostIds;
      }
      const excludedSet = new Set(excludedAuthorIds);
      const excludedCommentSet = new Set(excludedCommentIds);
      const [posts, total] = await this.data.findFeedPostsPage(namespace, filter, toPageWindow(query));
      return paginated(
        posts.map((post) => CommunityMapper.toResponse(post, user.sub, excludedSet, excludedCommentSet)),
        {
          page: query.page,
          limit: query.limit,
          total,
        },
      );
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.getFeed userId=${user.sub} tab=${query.tab}`, "Could not load the feed");
    }
  }

  async getMySubmissions(user: JwtPayload): Promise<MySubmissionsResDto> {
    try {
      this.logger.debug(`User ${user.sub} is loading their community submissions`);
      const namespace = this.tenantContext.getTenantId();
      const posts = await this.data.findMySubmissions(namespace, user.sub);

      let pendingCount = 0;
      let approvedCount = 0;
      let rejectedCount = 0;

      const dtos = posts.map((post) => {
        if (post.status === PostStatus.PENDING_APPROVAL) pendingCount++;
        else if (post.status === PostStatus.APPROVED) approvedCount++;
        else if (post.status === PostStatus.REJECTED) rejectedCount++;

        return CommunityMapper.toResponse(post, user.sub);
      });

      return {
        pendingCount,
        approvedCount,
        rejectedCount,
        posts: dtos,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.getMySubmissions userId=${user.sub}`, "Could not load your submissions");
    }
  }

  async toggleLike(user: JwtPayload, postId: string): Promise<PostLikeResDto> {
    try {
      this.logger.debug(`User ${user.sub} is toggling a like on community post ${postId}`);
      const namespace = this.tenantContext.getTenantId();
      const post = await this.requirePost(namespace, postId);
      await this.moderation.assertNotBlocked(namespace, user.sub, post.authorId);

      const likedList = Array.isArray(post.likedUserIds) ? [...post.likedUserIds] : [];
      const index = likedList.indexOf(user.sub);
      let isLikedByMe: boolean;

      if (index >= 0) {
        likedList.splice(index, 1);
        isLikedByMe = false;
      } else {
        likedList.push(user.sub);
        isLikedByMe = true;
      }

      post.likedUserIds = likedList;
      post.likeCount = likedList.length;
      post.updatedBy = user.sub;

      await this.data.savePost(namespace, post);

      return {
        likeCount: post.likeCount,
        isLikedByMe,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.toggleLike postId=${postId} userId=${user.sub}`, "Could not update the like");
    }
  }

  async addComment(
    user: JwtPayload,
    postId: string,
    dto: AddCommentDto,
  ): Promise<CommunityPostResDto> {
    try {
      this.logger.debug(`User ${user.sub} is commenting on community post ${postId} body=${JSON.stringify(redactSecrets(dto))}`);
      await this.moderation.assertContentClean([dto.content]);
      const namespace = this.tenantContext.getTenantId();
      const post = await this.requirePost(namespace, postId);
      await this.moderation.assertNotBlocked(namespace, user.sub, post.authorId);
      const excludedSet = new Set(await this.moderation.getExcludedUserIds(namespace, user.sub));
      const excludedCommentSet = new Set(
        await this.moderation.getReportedTargetIds(namespace, user.sub, ModerationTargetType.COMMENT),
      );

      const commentsList = Array.isArray(post.comments) ? [...post.comments] : [];
      commentsList.push(
        CommunityMapper.toCommentItem(user.sub, resolveCommentAuthorName(user.email), resolveAuthorRole(user.roles), dto.content),
      );
      post.comments = commentsList;
      post.commentCount = commentsList.length;
      post.updatedBy = user.sub;

      const saved = await this.data.savePost(namespace, post);
      return CommunityMapper.toResponse(saved, user.sub, excludedSet, excludedCommentSet);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.addComment postId=${postId} userId=${user.sub}`, "Could not add the comment");
    }
  }

  async deletePost(user: JwtPayload, postId: string): Promise<void> {
    try {
      this.logger.debug(`User ${user.sub} is deleting community post ${postId}`);
      const namespace = this.tenantContext.getTenantId();
      const post = await this.requirePost(namespace, postId);

      const isAuthor = post.authorId === user.sub;
      if (!isAuthor && !isCommunityAdmin(user.roles)) {
        throw new HttpException(POST_DELETE_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }

      const actorId = getAuditContext().userId ?? user.sub;
      await this.data.softDelete(namespace, postId, actorId);
      this.logger.log(`Soft deleted community post ${postId} by ${user.sub}`);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.deletePost postId=${postId} userId=${user.sub}`, "Could not delete the post");
    }
  }

  private async requirePost(namespace: string, postId: string): Promise<CommunityPost> {
    try {
      this.logger.debug(`Loading community post ${postId} in namespace ${namespace}`);
      const post = await this.data.findPostById(namespace, postId);
      if (!post) {
        throw new HttpException(POST_NOT_FOUND_MESSAGE, HttpStatus.NOT_FOUND);
      }
      return post;
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.requirePost postId=${postId} namespace=${namespace}`, "Could not load the post");
    }
  }

  private async findAuthorDirectoryInfo(namespace: string, userId: string): Promise<AuthorDirectoryInfo | null> {
    try {
      this.logger.debug(`Loading directory info for author ${userId} in namespace ${namespace}`);
      const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, [userId]);
      const account = profiles.find((profile) => profile.userId === userId);
      return account ? buildAuthorDirectoryInfo({ loginId: account.loginId, directory: account.directory }) : null;
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.findAuthorDirectoryInfo userId=${userId} namespace=${namespace}`, "Could not load the post author");
    }
  }

  private async buildFeedFilter(tab: string | undefined, userId: string): Promise<CommunityFeedFilter> {
    try {
      this.logger.debug(`Building community feed filter for user ${userId} tab=${tab}`);
      if (tab === CommunityFeedTab.FOLLOWING && userId) {
        try {
          const peerIds = await this.connect.listAcceptedPeerUserIds(userId);
          return { authorIds: Array.from(new Set([userId, ...peerIds])) };
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          this.logger.warn(`Connection lookup failed for user ${userId}; showing only their own posts: ${reason}`);
          return { authorIds: [userId] };
        }
      }
      if (tab === CommunityFeedTab.CLUBS) {
        try {
          const leadUserIds = await this.connect.listClubLeadUserIds();
          return { clubLeadUserIds: leadUserIds };
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          this.logger.warn(`Club lead lookup failed; filtering club posts by keyword only: ${reason}`);
          return { useClubKeywordFallback: true };
        }
      }
      return {};
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.buildFeedFilter userId=${userId} tab=${tab}`, "Could not load the feed");
    }
  }

  async getPostForModeration(namespace: string, postId: string): Promise<CommunityModerationTarget> {
    try {
      this.logger.debug(`Loading post ${postId} for moderation in namespace ${namespace}`);
      const post = await this.data.findPostById(namespace, postId);
      if (!post || post.status === PostStatus.REJECTED) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: post.authorId,
        parentTargetId: null,
        contentSnapshot: post.content,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.getPostForModeration postId=${postId}`, "Could not inspect the post");
    }
  }

  async getCommentForModeration(
    namespace: string,
    commentId: string,
    postId?: string,
  ): Promise<CommunityModerationTarget> {
    try {
      this.logger.debug(`Loading comment ${commentId} for moderation in namespace ${namespace}`);
      const post = postId
        ? await this.data.findPostById(namespace, postId)
        : await this.data.findPostContainingComment(namespace, commentId);
      if (!post || !Array.isArray(post.comments)) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      const comment = post.comments.find((item) => item.id === commentId);
      if (!comment) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: comment.authorId,
        parentTargetId: post.id,
        contentSnapshot: comment.content,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.getCommentForModeration commentId=${commentId}`, "Could not inspect the comment");
    }
  }

  async removePostForModeration(namespace: string, postId: string, actorId: string): Promise<boolean> {
    try {
      this.logger.debug(`Moderator ${actorId} removing post ${postId} in namespace ${namespace}`);
      const post = await this.data.findPostById(namespace, postId);
      if (!post) return false;
      await this.data.softDelete(namespace, postId, actorId);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.removePostForModeration postId=${postId}`, "Could not remove the post");
    }
  }

  async removeCommentForModeration(
    namespace: string,
    commentId: string,
    actorId: string,
    postId?: string,
  ): Promise<boolean> {
    try {
      this.logger.debug(`Moderator ${actorId} removing comment ${commentId} in namespace ${namespace}`);
      const post = postId
        ? await this.data.findPostById(namespace, postId)
        : await this.data.findPostContainingComment(namespace, commentId);
      if (!post || !Array.isArray(post.comments)) return false;

      const filtered = post.comments.filter((item) => item.id !== commentId);
      if (filtered.length === post.comments.length) return false;

      post.comments = filtered;
      post.commentCount = filtered.length;
      post.updatedBy = actorId;
      await this.data.savePost(namespace, post);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityService.removeCommentForModeration commentId=${commentId}`, "Could not remove the comment");
    }
  }
}
