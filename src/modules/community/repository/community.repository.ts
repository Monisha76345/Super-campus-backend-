import { EntityManager } from "typeorm";
import { CampusDirectory } from "src/modules/user/entity/campus-directory.model";
import { UserAccount } from "src/modules/user/entity/user.model";
import {
  CLUB_AUTHOR_ROLES,
  CLUB_CONTENT_HASHTAG_PATTERN,
  CLUB_CONTENT_TAG_PATTERN,
  FEED_DEFAULT_LIMIT,
} from "../constants/community.constants";
import { CommunityPost } from "../entity/community-post.model";
import { PostStatus } from "../entity/enums/post-status.enum";
import type { AuthorAccountRecord, CommunityFeedFilter } from "../types/community.types";

export class CommunityRepository {
  constructor(private readonly manager: EntityManager) {}

  async savePost(post: CommunityPost): Promise<CommunityPost> {
    return this.manager.getRepository(CommunityPost).save(post);
  }

  async findPostById(id: string): Promise<CommunityPost | null> {
    return this.manager.getRepository(CommunityPost).findOne({
      where: { id },
    });
  }

  async findFeedPosts(
    campusId: string,
    limit: number = FEED_DEFAULT_LIMIT,
    offset: number = 0,
    filter: CommunityFeedFilter = {},
  ): Promise<CommunityPost[]> {
    const qb = this.manager
      .getRepository(CommunityPost)
      .createQueryBuilder("post")
      .where("post.campusId = :campusId", { campusId })
      .andWhere("post.status = :status", { status: PostStatus.APPROVED })
      .andWhere("post.deletedAt IS NULL");

    if (filter.authorIds) {
      qb.andWhere("post.authorId IN (:...authorIds)", { authorIds: filter.authorIds });
    } else if (filter.clubLeadUserIds) {
      const leadUserIds = filter.clubLeadUserIds;
      qb.andWhere(
        "(post.authorRole IN (:...clubRoles) OR post.content LIKE :clubTag OR post.content LIKE :clubHash" +
        (leadUserIds.length > 0 ? " OR post.authorId IN (:...leadUserIds)" : "") +
        ")",
        {
          clubRoles: CLUB_AUTHOR_ROLES,
          clubTag: CLUB_CONTENT_TAG_PATTERN,
          clubHash: CLUB_CONTENT_HASHTAG_PATTERN,
          ...(leadUserIds.length > 0 ? { leadUserIds } : {}),
        },
      );
    } else if (filter.useClubKeywordFallback) {
      qb.andWhere("(post.content LIKE :clubTag OR post.authorRole = 'CLUB')", { clubTag: CLUB_CONTENT_TAG_PATTERN });
    }

    return qb.orderBy("post.createdAt", "DESC").take(limit).skip(offset).getMany();
  }

  async findMySubmissions(
    campusId: string,
    authorId: string,
  ): Promise<CommunityPost[]> {
    return this.manager
      .getRepository(CommunityPost)
      .createQueryBuilder("post")
      .where("post.campusId = :campusId", { campusId })
      .andWhere("post.authorId = :authorId", { authorId })
      .andWhere("post.deletedAt IS NULL")
      .orderBy("post.createdAt", "DESC")
      .getMany();
  }

  async softDelete(id: string, deletedBy: string): Promise<void> {
    await this.manager
      .getRepository(CommunityPost)
      .update(id, {
        deletedAt: new Date(),
        deletedBy,
        status: PostStatus.REJECTED,
      });
  }

  async findAuthorAccount(userId: string): Promise<AuthorAccountRecord | null> {
    const user = await this.manager.getRepository(UserAccount).findOne({
      where: { id: userId },
    });
    if (!user) return null;

    const directory = user.directoryId
      ? await this.manager.getRepository(CampusDirectory).findOne({
          where: { id: user.directoryId },
        })
      : null;

    return { loginId: user.loginId, directory };
  }
}
