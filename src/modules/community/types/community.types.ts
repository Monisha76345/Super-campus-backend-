import type { DirectoryPersonSummary } from "src/modules/user/types/user-directory.types";

export interface PostCommentItem {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorAvatar: string | null;
  content: string;
  createdAt: string;
}

export interface CommunityFeedFilter {
  authorIds?: string[];
  clubLeadUserIds?: string[];
  useClubKeywordFallback?: boolean;
  excludedAuthorIds?: string[];
  excludedPostIds?: string[];
}

export interface CommunityModerationTarget {
  exists: boolean;
  targetAuthorId: string | null;
  parentTargetId: string | null;
  contentSnapshot: string | null;
}

export interface StoryFeedExclusionFilter {
  excludedAuthorIds?: string[];
  excludedStoryIds?: string[];
}

export interface AuthorAccountRecord {
  loginId: string;
  directory: DirectoryPersonSummary | null;
}

export interface AuthorDirectoryInfo {
  fullName: string;
  loginId: string;
  usn: string | null;
}

export interface AuthorIdentity {
  authorName: string;
  authorHandle: string | null;
}

export interface NewPostInput {
  id: string;
  campusId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorHandle: string | null;
}

export interface NewStoryInput {
  id: string;
  campusId: string;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  authorAvatar: string | null;
  expiresAt: Date;
}

export interface StoryAuthorProfile {
  authorName: string;
  authorHandle: string | null;
  authorAvatar: string | null;
}
