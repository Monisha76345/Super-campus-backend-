import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { PageWindow } from "src/core/common/types/pagination.types";
import { DbClientService } from "src/core/database/db-client.service";
import { MarketplaceItem } from "../entity/marketplace-item.model";
import { MarketplaceItemLike } from "../entity/marketplace-like.model";
import { MarketplaceRepository } from "../repository/marketplace.repository";
import { MarketplaceListFilters, MarketplaceTransaction } from "../types/marketplace.types";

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

  async transaction<T>(namespace: string, work: (tx: MarketplaceTransaction) => Promise<T>): Promise<T> {
    try {
      this.logger.debug(`Starting marketplace transaction namespace=${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return await manager.transaction((txManager) => work(this.toTransaction(new MarketplaceRepository(txManager))));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.transaction namespace=${namespace}`,
        "Could not save the listing changes",
      );
    }
  }

  private toTransaction(repository: MarketplaceRepository): MarketplaceTransaction {
    return {
      findLike: (itemId, userId) => repository.findLike(itemId, userId),
      saveLike: (like) => repository.saveLike(like),
      deleteLike: (likeId) => repository.deleteLike(likeId),
      adjustLikeCount: (itemId, delta) => repository.adjustLikeCount(itemId, delta),
      softDeleteItem: (itemId, actorId) => repository.softDelete(itemId, actorId),
    };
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

  async findPage(
    namespace: string,
    options: MarketplaceListFilters,
    window: PageWindow,
  ): Promise<[MarketplaceItem[], number]> {
    try {
      this.logger.debug(
        `Listing marketplace items page namespace=${namespace} filters=${JSON.stringify(options)} skip=${window.skip} take=${window.take}`,
      );
      return await (await this.repo(namespace)).findPage(options, window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceDataService.findPage namespace=${namespace}`, "Could not load the listings");
    }
  }

  async findMyItemsPage(namespace: string, sellerId: string, window: PageWindow): Promise<[MarketplaceItem[], number]> {
    try {
      this.logger.debug(
        `Listing marketplace items page for seller ${sellerId} namespace=${namespace} skip=${window.skip} take=${window.take}`,
      );
      return await (await this.repo(namespace)).findMyItemsPage(sellerId, window);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.findMyItemsPage namespace=${namespace} sellerId=${sellerId}`,
        "Could not load your listings",
      );
    }
  }

  async findPendingPage(namespace: string, window: PageWindow): Promise<[MarketplaceItem[], number]> {
    try {
      this.logger.debug(`Listing pending marketplace items page namespace=${namespace} skip=${window.skip} take=${window.take}`);
      return await (await this.repo(namespace)).findPendingPage(window);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceDataService.findPendingPage namespace=${namespace}`,
        "Could not load the review queue",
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
}
