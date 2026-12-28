import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DbClientService } from "src/core/database/db-client.service";
import { CommunityStory } from "../entity/community-story.model";
import { CommunityStoryView } from "../entity/community-story-view.model";
import { CommunityStoryRepository } from "../repository/community-story.repository";
import type { StoryFeedExclusionFilter } from "../types/community.types";

@Injectable()
export class CommunityStoryDataService {
  private readonly logger = new Logger(CommunityStoryDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<CommunityStoryRepository> {
    try {
      this.logger.debug(`Opening community story repository for namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new CommunityStoryRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.repo namespace=${namespace}`, "Could not connect to the campus database");
    }
  }

  async saveStory(namespace: string, story: CommunityStory): Promise<CommunityStory> {
    try {
      this.logger.debug(`Saving community story ${story.id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveStory(story);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.saveStory storyId=${story.id} namespace=${namespace}`, "Could not save the story");
    }
  }

  async findStoryById(namespace: string, id: string): Promise<CommunityStory | null> {
    try {
      this.logger.debug(`Loading community story ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findStoryById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.findStoryById storyId=${id} namespace=${namespace}`, "Could not load the story");
    }
  }

  async findActiveStories(
    namespace: string,
    viewerId: string,
    now: Date,
    limit: number,
    exclusions?: StoryFeedExclusionFilter,
  ): Promise<CommunityStory[]> {
    try {
      this.logger.debug(`Loading active stories for viewer ${viewerId} in namespace ${namespace} (limit=${limit})`);
      return await (await this.repo(namespace)).findActiveStories(namespace, viewerId, now, limit, exclusions);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.findActiveStories viewerId=${viewerId} namespace=${namespace}`, "Could not load stories");
    }
  }

  async findViewsByViewer(namespace: string, viewerId: string, storyIds: string[]): Promise<CommunityStoryView[]> {
    try {
      this.logger.debug(`Loading views and likes of viewer ${viewerId} on ${storyIds.length} stories in namespace ${namespace}`);
      if (!storyIds.length) return [];
      return await (await this.repo(namespace)).findViewsByViewer(viewerId, storyIds);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.findViewsByViewer viewerId=${viewerId} namespace=${namespace}`, "Could not load stories");
    }
  }

  /** Records the view if missing, then sets the like; returns true when the like state changed. */
  async setLike(namespace: string, view: CommunityStoryView, liked: boolean): Promise<boolean> {
    try {
      this.logger.debug(`Setting like=${liked} on story ${view.storyId} by ${view.viewerId} in namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return await manager.transaction(async (tx) => {
        const repo = new CommunityStoryRepository(tx);
        const isFirstView = await repo.insertViewIfNew(view);
        if (isFirstView) {
          await repo.incrementViewCount(view.storyId);
        }
        const changed = await repo.setViewLiked(view.storyId, view.viewerId, liked);
        if (changed && liked) await repo.incrementLikeCount(view.storyId);
        if (changed && !liked) await repo.decrementLikeCount(view.storyId);
        return changed;
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.setLike storyId=${view.storyId} namespace=${namespace}`, "Could not update the like");
    }
  }

  async recordView(namespace: string, view: CommunityStoryView): Promise<void> {
    try {
      this.logger.debug(`Recording view of story ${view.storyId} by ${view.viewerId} in namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      await manager.transaction(async (tx) => {
        const repo = new CommunityStoryRepository(tx);
        const isFirstView = await repo.insertViewIfNew(view);
        if (isFirstView) {
          await repo.incrementViewCount(view.storyId);
        }
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.recordView storyId=${view.storyId} namespace=${namespace}`, "Could not mark the story as seen");
    }
  }

  async findViewsByStory(namespace: string, storyId: string, limit: number): Promise<CommunityStoryView[]> {
    try {
      this.logger.debug(`Loading viewers of story ${storyId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findViewsByStory(storyId, limit);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.findViewsByStory storyId=${storyId} namespace=${namespace}`, "Could not load the story viewers");
    }
  }

  async softDeleteStory(namespace: string, id: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`User ${actorId} is soft deleting community story ${id} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDeleteStory(id, actorId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityStoryDataService.softDeleteStory storyId=${id} namespace=${namespace}`, "Could not delete the story");
    }
  }
}
