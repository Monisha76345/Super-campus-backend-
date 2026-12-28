import { EntityManager, In } from "typeorm";
import { CommunityStory } from "../entity/community-story.model";
import { CommunityStoryView } from "../entity/community-story-view.model";
import { PostVisibility } from "../entity/enums/post-visibility.enum";
import type { StoryFeedExclusionFilter } from "../types/community.types";

export class CommunityStoryRepository {
  constructor(private readonly manager: EntityManager) {}

  async saveStory(story: CommunityStory): Promise<CommunityStory> {
    return this.manager.getRepository(CommunityStory).save(story);
  }

  async findStoryById(id: string): Promise<CommunityStory | null> {
    return this.manager.getRepository(CommunityStory).findOne({ where: { id } });
  }

  /** Newest first, so the row cap drops the oldest stories rather than the freshest ones. */
  async findActiveStories(
    campusId: string,
    viewerId: string,
    now: Date,
    limit: number,
    exclusions?: StoryFeedExclusionFilter,
  ): Promise<CommunityStory[]> {
    const qb = this.manager
      .getRepository(CommunityStory)
      .createQueryBuilder("story")
      .where("story.campusId = :campusId", { campusId })
      .andWhere("story.expiresAt > :now", { now })
      .andWhere("story.deletedAt IS NULL")
      .andWhere("(story.visibility <> :onlyMe OR story.authorId = :viewerId)", {
        onlyMe: PostVisibility.ONLY_ME,
        viewerId,
      });

    if (exclusions?.excludedAuthorIds?.length) {
      qb.andWhere("story.authorId NOT IN (:...excludedAuthorIds)", {
        excludedAuthorIds: exclusions.excludedAuthorIds,
      });
    }

    if (exclusions?.excludedStoryIds?.length) {
      qb.andWhere("story.id NOT IN (:...excludedStoryIds)", {
        excludedStoryIds: exclusions.excludedStoryIds,
      });
    }

    return qb
      .orderBy("story.createdAt", "DESC")
      .addOrderBy("story.id", "ASC")
      .take(limit)
      .getMany();
  }

  async findViewsByViewer(viewerId: string, storyIds: string[]): Promise<CommunityStoryView[]> {
    return this.manager.getRepository(CommunityStoryView).find({
      select: { storyId: true, likedAt: true },
      where: { viewerId, storyId: In(storyIds) },
    });
  }

  /** Returns true only when the like state actually changed. */
  async setViewLiked(storyId: string, viewerId: string, liked: boolean): Promise<boolean> {
    const result = await this.manager
      .getRepository(CommunityStoryView)
      .createQueryBuilder()
      .update(CommunityStoryView)
      .set({ likedAt: liked ? new Date() : null })
      .where("storyId = :storyId AND viewerId = :viewerId", { storyId, viewerId })
      .andWhere(liked ? "likedAt IS NULL" : "likedAt IS NOT NULL")
      .execute();
    return (result.affected ?? 0) > 0;
  }

  async incrementLikeCount(storyId: string): Promise<void> {
    await this.manager.getRepository(CommunityStory).increment({ id: storyId }, "likeCount", 1);
  }

  async decrementLikeCount(storyId: string): Promise<void> {
    await this.manager
      .getRepository(CommunityStory)
      .createQueryBuilder()
      .update(CommunityStory)
      .set({ likeCount: () => "GREATEST(likeCount - 1, 0)" })
      .where("id = :storyId", { storyId })
      .execute();
  }

  /** Returns true only when this viewer had not seen the story before. */
  async insertViewIfNew(view: CommunityStoryView): Promise<boolean> {
    const result = await this.manager
      .createQueryBuilder()
      .insert()
      .into(CommunityStoryView)
      .values({ id: view.id, storyId: view.storyId, viewerId: view.viewerId })
      .orIgnore()
      .execute();
    const header = result.raw as { affectedRows?: number } | undefined;
    return (header?.affectedRows ?? 0) > 0;
  }

  async incrementViewCount(storyId: string): Promise<void> {
    await this.manager.getRepository(CommunityStory).increment({ id: storyId }, "viewCount", 1);
  }

  async findViewsByStory(storyId: string, limit: number): Promise<CommunityStoryView[]> {
    return this.manager.getRepository(CommunityStoryView).find({
      where: { storyId },
      order: { viewedAt: "DESC", id: "ASC" },
      take: limit,
    });
  }

  async softDeleteStory(id: string, actorId: string): Promise<void> {
    await this.manager.getRepository(CommunityStory).update(id, {
      deletedAt: new Date(),
      deletedBy: actorId,
      updatedBy: actorId,
    });
  }
}
