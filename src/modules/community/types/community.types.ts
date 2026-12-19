import { CampusDirectory } from "src/modules/user/entity/campus-directory.model";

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
}

export interface AuthorAccountRecord {
  loginId: string;
  directory: CampusDirectory | null;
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
