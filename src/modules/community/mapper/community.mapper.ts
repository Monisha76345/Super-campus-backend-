import { randomUUID } from "crypto";
import { CreatePostDto } from "../dto/request/create-post.req.dto";
import { CommunityPostResDto } from "../dto/response/community-post.res.dto";
import { CommunityPost } from "../entity/community-post.model";
import { PostStatus } from "../entity/enums/post-status.enum";
import { PostVisibility } from "../entity/enums/post-visibility.enum";
import { formatUsnStyleName } from "../helpers/community-author.helper";
import type { NewPostInput, PostCommentItem } from "../types/community.types";

export class CommunityMapper {
  static toResponse(
    post: CommunityPost,
    currentUserId: string,
    excludedAuthorIds?: Set<string>,
    excludedCommentIds?: Set<string>,
  ): CommunityPostResDto {
    const likedList = Array.isArray(post.likedUserIds) ? post.likedUserIds : [];
    const rawComments = Array.isArray(post.comments) ? post.comments : [];
    const hasExclusions = Boolean(excludedAuthorIds?.size || excludedCommentIds?.size);
    const commentsList = hasExclusions
      ? rawComments.filter(
          (comment) =>
            !excludedAuthorIds?.has(comment.authorId) && !excludedCommentIds?.has(comment.id),
        )
      : rawComments;
    const media = Array.isArray(post.mediaUrls) ? post.mediaUrls : [];

    let displayName = post.authorName;
    let displayHandle = post.authorHandle;
    const formattedName = formatUsnStyleName(post.authorName);
    if (formattedName !== null) {
      displayName = formattedName;
      if (!displayHandle) {
        displayHandle = `@${post.authorName.toLowerCase()}`;
      }
    }

    return {
      id: post.id,
      campusId: post.campusId,
      authorId: post.authorId,
      authorName: displayName,
      authorRole: post.authorRole,
      authorHandle: displayHandle,
      authorAvatar: post.authorAvatar,
      content: post.content,
      mediaUrls: media,
      visibility: post.visibility,
      status: post.status,
      rejectionReason: post.rejectionReason,
      likeCount: post.likeCount || likedList.length,
      commentCount: hasExclusions ? commentsList.length : post.commentCount || rawComments.length,
      isLikedByMe: likedList.includes(currentUserId),
      comments: commentsList,
      createdAt: post.createdAt ? new Date(post.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: post.updatedAt ? new Date(post.updatedAt).toISOString() : new Date().toISOString(),
    };
  }

  static toNewPostEntity(dto: CreatePostDto, input: NewPostInput): CommunityPost {
    const post = new CommunityPost();
    post.id = input.id;
    post.campusId = input.campusId;
    post.authorId = input.authorId;
    post.authorName = input.authorName;
    post.authorRole = input.authorRole;
    post.authorHandle = input.authorHandle;
    post.authorAvatar = null;
    post.content = dto.content.trim();
    post.mediaUrls = dto.mediaUrls && dto.mediaUrls.length > 0 ? dto.mediaUrls : [];
    post.visibility = dto.visibility || PostVisibility.CAMPUS;
    post.status = PostStatus.APPROVED; // Direct publish for seamless engagement
    post.rejectionReason = null;
    post.likeCount = 0;
    post.likedUserIds = [];
    post.commentCount = 0;
    post.comments = [];
    post.createdBy = input.authorId;
    post.updatedBy = input.authorId;
    return post;
  }

  static toCommentItem(authorId: string, authorName: string, authorRole: string, content: string): PostCommentItem {
    return {
      id: randomUUID(),
      authorId,
      authorName,
      authorRole,
      authorAvatar: null,
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
  }
}
