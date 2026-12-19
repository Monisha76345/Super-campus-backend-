import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DbClientService } from "src/core/database/db-client.service";
import { MarketplaceItem } from "../entity/marketplace-item.model";
import { MarketplaceItemLike } from "../entity/marketplace-like.model";
import { MarketplaceRepository } from "../repository/marketplace.repository";
import { MarketplaceListFilters } from "../types/marketplace.types";

@Injectable()
export class MarketplaceDataService {
  private readonly logger = new Logger(MarketplaceDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<MarketplaceRepository> {
    try {
      this.logger.debug(`Opening marketplace repository for namespace=${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new MarketplaceRepository(manager);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.repo namespace=${namespace}`,
        "Could not connect to the campus database",
      );
    }
  }

  async save(namespace: string, row: MarketplaceItem): Promise<MarketplaceItem> {
    try {
      this.logger.debug(`Saving marketplace item ${row.id} namespace=${namespace}`);
      return await (await this.repo(namespace)).save(row);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.save namespace=${namespace} itemId=${row.id}`,
        "Could not save the listing",
      );
    }
  }

  async findById(namespace: string, id: string): Promise<MarketplaceItem | null> {
    try {
      this.logger.debug(`Finding marketplace item ${id} namespace=${namespace}`);
      return await (await this.repo(namespace)).findById(id);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.findById namespace=${namespace} itemId=${id}`,
        "Could not load the listing",
      );
    }
  }

  async findAll(namespace: string, options?: MarketplaceListFilters): Promise<MarketplaceItem[]> {
    try {
      this.logger.debug(`Listing marketplace items namespace=${namespace} filters=${JSON.stringify(options ?? {})}`);
      return await (await this.repo(namespace)).findAll(options);
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceDataService.findAll namespace=${namespace}`, "Could not load the listings");
    }
  }

  async findMyItems(namespace: string, sellerId: string): Promise<MarketplaceItem[]> {
    try {
      this.logger.debug(`Listing marketplace items for seller ${sellerId} namespace=${namespace}`);
      return await (await this.repo(namespace)).findMyItems(sellerId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.findMyItems namespace=${namespace} sellerId=${sellerId}`,
        "Could not load your listings",
      );
    }
  }

  async findPending(namespace: string): Promise<MarketplaceItem[]> {
    try {
      this.logger.debug(`Listing pending marketplace items namespace=${namespace}`);
      return await (await this.repo(namespace)).findPending();
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.findPending namespace=${namespace}`,
        "Could not load the review queue",
      );
    }
  }

  async softDelete(namespace: string, id: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`Soft deleting marketplace item ${id} by user ${actorId} namespace=${namespace}`);
      return await (await this.repo(namespace)).softDelete(id, actorId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.softDelete namespace=${namespace} itemId=${id} userId=${actorId}`,
        "Could not delete the listing",
      );
    }
  }

  async findLike(namespace: string, itemId: string, userId: string): Promise<MarketplaceItemLike | null> {
    try {
      this.logger.debug(`Finding like on item ${itemId} by user ${userId} namespace=${namespace}`);
      return await (await this.repo(namespace)).findLike(itemId, userId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.findLike namespace=${namespace} itemId=${itemId} userId=${userId}`,
        "Could not load the like",
      );
    }
  }

  async saveLike(namespace: string, like: MarketplaceItemLike): Promise<MarketplaceItemLike> {
    try {
      this.logger.debug(`Saving like on item ${like.itemId} by user ${like.userId} namespace=${namespace}`);
      return await (await this.repo(namespace)).saveLike(like);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.saveLike namespace=${namespace} itemId=${like.itemId} userId=${like.userId}`,
        "Could not like the listing",
      );
    }
  }

  async deleteLike(namespace: string, id: string): Promise<void> {
    try {
      this.logger.debug(`Deleting like ${id} namespace=${namespace}`);
      return await (await this.repo(namespace)).deleteLike(id);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.deleteLike namespace=${namespace} likeId=${id}`,
        "Could not unlike the listing",
      );
    }
  }

  async getUserLikedItemIds(namespace: string, userId: string, itemIds: string[]): Promise<Set<string>> {
    try {
      this.logger.debug(`Loading likes by user ${userId} across ${itemIds.length} items namespace=${namespace}`);
      return await (await this.repo(namespace)).getUserLikedItemIds(userId, itemIds);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.getUserLikedItemIds namespace=${namespace} userId=${userId}`,
        "Could not load your likes",
      );
    }
  }

  async adjustLikeCount(namespace: string, itemId: string, delta: number): Promise<number> {
    try {
      this.logger.debug(`Adjusting like count of item ${itemId} by ${delta} namespace=${namespace}`);
      return await (await this.repo(namespace)).adjustLikeCount(itemId, delta);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.adjustLikeCount namespace=${namespace} itemId=${itemId}`,
        "Could not update the like count",
      );
    }
  }
}
