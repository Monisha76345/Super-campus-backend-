import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { DbClientService } from "src/core/database/db-client.service";
import { CommunityRepository } from "../repository/community.repository";
import { CommunityPost } from "../entity/community-post.model";
import type { CommunityFeedFilter } from "../types/community.types";

@Injectable()
export class CommunityDataService {
  private readonly logger = new Logger(CommunityDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<CommunityRepository> {
    try {
      this.logger.debug(`Opening community repository for namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new CommunityRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.repo namespace=${namespace}`, "Could not connect to the campus database");
    }
  }

  async savePost(namespace: string, post: CommunityPost): Promise<CommunityPost> {
    try {
      this.logger.debug(`Saving community post ${post.id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).savePost(post);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.savePost postId=${post.id} namespace=${namespace}`, "Could not save the post");
    }
  }

  async findPostById(namespace: string, id: string): Promise<CommunityPost | null> {
    try {
      this.logger.debug(`Loading community post ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findPostById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.findPostById postId=${id} namespace=${namespace}`, "Could not load the post");
    }
  }

  async findFeedPostsPage(
    namespace: string,
    filter: CommunityFeedFilter,
    window: PageWindow,
  ): Promise<[CommunityPost[], number]> {
    try {
      this.logger.debug(
        `Loading community feed in namespace ${namespace} (skip=${window.skip}, take=${window.take}) filter=${JSON.stringify(filter)}`,
      );
      return await (await this.repo(namespace)).findFeedPostsPage(namespace, filter, window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.findFeedPostsPage namespace=${namespace}`, "Could not load the feed");
    }
  }

  async findMySubmissions(
    namespace: string,
    authorId: string,
  ): Promise<CommunityPost[]> {
    try {
      this.logger.debug(`Loading submissions of author ${authorId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findMySubmissions(namespace, authorId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.findMySubmissions authorId=${authorId} namespace=${namespace}`, "Could not load your submissions");
    }
  }

  async findPostContainingComment(namespace: string, commentId: string): Promise<CommunityPost | null> {
    try {
      this.logger.debug(`Searching post containing comment ${commentId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findPostContainingComment(namespace, commentId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `CommunityDataService.findPostContainingComment commentId=${commentId} namespace=${namespace}`,
        "Could not load the comment",
      );
    }
  }

  async softDelete(namespace: string, id: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`User ${actorId} is soft deleting community post ${id} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDelete(id, actorId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.softDelete postId=${id} namespace=${namespace}`, "Could not delete the post");
    }
  }
}
