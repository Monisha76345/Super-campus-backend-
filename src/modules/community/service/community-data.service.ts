import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DbClientService } from "src/core/database/db-client.service";
import { CommunityRepository } from "../repository/community.repository";
import { CommunityPost } from "../entity/community-post.model";
import type { AuthorAccountRecord, CommunityFeedFilter } from "../types/community.types";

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

  async findFeedPosts(
    namespace: string,
    limit: number,
    offset: number,
    filter: CommunityFeedFilter,
  ): Promise<CommunityPost[]> {
    try {
      this.logger.debug(`Loading community feed in namespace ${namespace} limit=${limit} offset=${offset} filter=${JSON.stringify(filter)}`);
      return await (await this.repo(namespace)).findFeedPosts(namespace, limit, offset, filter);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.findFeedPosts namespace=${namespace}`, "Could not load the feed");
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

  async softDelete(namespace: string, id: string, deletedBy: string): Promise<void> {
    try {
      this.logger.debug(`User ${deletedBy} is soft deleting community post ${id} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDelete(id, deletedBy);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.softDelete postId=${id} namespace=${namespace}`, "Could not delete the post");
    }
  }

  async findAuthorAccount(namespace: string, userId: string): Promise<AuthorAccountRecord | null> {
    try {
      this.logger.debug(`Loading author account ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findAuthorAccount(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `CommunityDataService.findAuthorAccount userId=${userId} namespace=${namespace}`, "Could not load the post author");
    }
  }
}
