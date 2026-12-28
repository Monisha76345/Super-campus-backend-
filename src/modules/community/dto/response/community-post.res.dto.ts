import { PostStatus } from "../../entity/enums/post-status.enum";
import { PostVisibility } from "../../entity/enums/post-visibility.enum";
import type { PostCommentItem } from "../../types/community.types";

export class CommunityPostResDto {
  id: string;
  campusId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorHandle: string | null;
  authorAvatar: string | null;
  content: string;
  mediaUrls: string[];
  visibility: PostVisibility;
  status: PostStatus;
  rejectionReason: string | null;
  likeCount: number;
  commentCount: number;
  isLikedByMe: boolean;
  comments: PostCommentItem[];
  createdAt: string;
  updatedAt: string;
}

export class MySubmissionsResDto {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  posts: CommunityPostResDto[];
}
