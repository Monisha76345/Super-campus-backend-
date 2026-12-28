import { EntityManager } from "typeorm";
import type { PageWindow } from "src/core/common/types/pagination.types";
import {
  CLUB_AUTHOR_ROLES,
  CLUB_CONTENT_HASHTAG_PATTERN,
  CLUB_CONTENT_TAG_PATTERN,
} from "../constants/community.constants";
import { CommunityPost } from "../entity/community-post.model";
import { PostStatus } from "../entity/enums/post-status.enum";
import type { CommunityFeedFilter } from "../types/community.types";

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

  async findFeedPostsPage(
    campusId: string,
    filter: CommunityFeedFilter,
    window: PageWindow,
  ): Promise<[CommunityPost[], number]> {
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

    if (filter.excludedAuthorIds?.length) {
      qb.andWhere("post.authorId NOT IN (:...excludedAuthorIds)", {
        excludedAuthorIds: filter.excludedAuthorIds,
      });
    }

    if (filter.excludedPostIds?.length) {
      qb.andWhere("post.id NOT IN (:...excludedPostIds)", {
        excludedPostIds: filter.excludedPostIds,
      });
    }

    return qb
      .orderBy("post.createdAt", "DESC")
      .addOrderBy("post.id", "ASC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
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

  async findPostContainingComment(campusId: string, commentId: string): Promise<CommunityPost | null> {
    return this.manager
      .getRepository(CommunityPost)
      .createQueryBuilder("post")
      .where("post.campusId = :campusId", { campusId })
      .andWhere("post.deletedAt IS NULL")
      .andWhere("CAST(post.comments AS CHAR) LIKE :commentIdPattern", {
        commentIdPattern: `%"${commentId}"%`,
      })
      .getOne();
  }

  async softDelete(id: string, actorId: string): Promise<void> {
    await this.manager
      .getRepository(CommunityPost)
      .update(id, {
        deletedAt: new Date(),
        deletedBy: actorId,
        updatedBy: actorId,
        status: PostStatus.REJECTED,
      });
  }
}
