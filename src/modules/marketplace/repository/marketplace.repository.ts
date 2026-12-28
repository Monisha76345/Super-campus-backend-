import { EntityManager, In } from "typeorm";
import { PageWindow } from "src/core/common/types/pagination.types";
import { MarketplaceStatus } from "../entity/enums/marketplace-status.enum";
import { MarketplaceItem } from "../entity/marketplace-item.model";
import { MarketplaceItemLike } from "../entity/marketplace-like.model";
import { MarketplaceListFilters } from "../types/marketplace.types";

export class MarketplaceRepository {
  constructor(private readonly manager: EntityManager) {}

  async save(row: MarketplaceItem): Promise<MarketplaceItem> {
    return this.manager.getRepository(MarketplaceItem).save(row);
  }

  async findById(id: string): Promise<MarketplaceItem | null> {
    return this.manager.getRepository(MarketplaceItem).findOne({
      where: { id },
    });
  }

  async findPage(options: MarketplaceListFilters, window: PageWindow): Promise<[MarketplaceItem[], number]> {
    const qb = this.manager
      .getRepository(MarketplaceItem)
      .createQueryBuilder("item")
      .orderBy("item.createdAt", "DESC")
      .addOrderBy("item.id", "DESC");

    if (options?.status) {
      qb.andWhere("item.status = :status", { status: options.status });
    }

    if (options?.listingType) {
      const typeUpper = options.listingType.toUpperCase();
      if (typeUpper === "CAMPUS_STORE") {
        qb.andWhere(
          "(item.listingType = 'CAMPUS_STORE' OR item.sellerRole IN ('CAMPUS_ADMIN', 'ADMIN', 'admin', 'campus_admin'))"
        );
      } else if (typeUpper === "BUY_SELL") {
        qb.andWhere(
          "(item.listingType = 'BUY_SELL' AND (item.sellerRole NOT IN ('CAMPUS_ADMIN', 'ADMIN', 'admin', 'campus_admin') OR item.sellerRole IS NULL))"
        );
      }
    }

    if (options?.category && options.category.toLowerCase() !== "all") {
      qb.andWhere("item.category = :category", { category: options.category });
    }

    if (options?.condition) {
      qb.andWhere("item.condition = :condition", { condition: options.condition });
    }

    if (options?.sellerRole) {
      const roleUpper = options.sellerRole.toUpperCase();
      if (roleUpper === "CAMPUS_ADMIN" || roleUpper === "ADMIN") {
        qb.andWhere(
          "(item.sellerRole = 'CAMPUS_ADMIN' OR item.sellerRole = 'ADMIN' OR item.sellerRole = 'admin' OR item.sellerRole = 'campus_admin')"
        );
      } else {
        qb.andWhere("item.sellerRole = :sellerRole", { sellerRole: options.sellerRole });
      }
    }

    if (options?.search && options.search.trim()) {
      qb.andWhere(
        "(item.title LIKE :search OR item.description LIKE :search)",
        { search: `%${options.search.trim()}%` }
      );
    }

    if (options?.excludedSellerIds?.length) {
      qb.andWhere("item.sellerId NOT IN (:...excludedSellerIds)", {
        excludedSellerIds: options.excludedSellerIds,
      });
    }

    if (options?.excludedItemIds?.length) {
      qb.andWhere("item.id NOT IN (:...excludedItemIds)", {
        excludedItemIds: options.excludedItemIds,
      });
    }

    return qb.skip(window.skip).take(window.take).getManyAndCount();
  }

  async findMyItemsPage(sellerId: string, window: PageWindow): Promise<[MarketplaceItem[], number]> {
    return this.manager
      .getRepository(MarketplaceItem)
      .createQueryBuilder("item")
      .where("item.sellerId = :sellerId", { sellerId })
      .orderBy("item.createdAt", "DESC")
      .addOrderBy("item.id", "DESC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }

  async findPendingPage(window: PageWindow): Promise<[MarketplaceItem[], number]> {
    return this.manager
      .getRepository(MarketplaceItem)
      .createQueryBuilder("item")
      .where("item.status = :status", { status: MarketplaceStatus.PENDING_APPROVAL })
      .orderBy("item.createdAt", "DESC")
      .addOrderBy("item.id", "DESC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }

  async softDelete(id: string, actorId: string): Promise<void> {
    await this.manager.getRepository(MarketplaceItem).update(id, {
      deletedBy: actorId,
      updatedBy: actorId,
    });
    await this.manager.getRepository(MarketplaceItem).softDelete(id);
  }

  async findLike(itemId: string, userId: string): Promise<MarketplaceItemLike | null> {
    return this.manager.getRepository(MarketplaceItemLike).findOne({
      where: { itemId, userId },
    });
  }

  async saveLike(like: MarketplaceItemLike): Promise<MarketplaceItemLike> {
    return this.manager.getRepository(MarketplaceItemLike).save(like);
  }

  async deleteLike(id: string): Promise<void> {
    await this.manager.getRepository(MarketplaceItemLike).delete(id);
  }

  async getUserLikedItemIds(userId: string, itemIds: string[]): Promise<Set<string>> {
    if (!itemIds.length) return new Set();
    const likes = await this.manager.getRepository(MarketplaceItemLike).find({
      where: {
        userId,
        itemId: In(itemIds),
      },
      select: ["itemId"],
    });
    return new Set(likes.map((l) => l.itemId));
  }

  async adjustLikeCount(itemId: string, delta: number): Promise<number> {
    await this.manager
      .createQueryBuilder()
      .update(MarketplaceItem)
      .set({
        likeCount: () => `GREATEST(0, likeCount + (${delta}))`,
      })
      .where("id = :id", { id: itemId })
      .execute();

    const updated = await this.findById(itemId);
    return updated?.likeCount ?? 0;
  }
}
