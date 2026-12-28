import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { MarketplaceCondition } from "../entity/enums/marketplace-condition.enum";
import { MarketplaceStatus } from "../entity/enums/marketplace-status.enum";
import { MarketplaceItemLike } from "../entity/marketplace-like.model";

export type MarketplaceMemberPayload = JwtPayload & {
  name?: string;
  fullName?: string;
  role?: string;
};

export interface MarketplaceListFilters {
  status?: MarketplaceStatus;
  category?: string;
  condition?: MarketplaceCondition;
  search?: string;
  sellerRole?: string;
  listingType?: string;
  excludedSellerIds?: string[];
  excludedItemIds?: string[];
}

export interface MarketplaceModerationTarget {
  exists: boolean;
  targetAuthorId: string | null;
  parentTargetId: string | null;
  contentSnapshot: string | null;
}

export interface MarketplaceItemEntityParams {
  itemId: string;
  campusId: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string | undefined;
  isAdmin: boolean;
  approvedAt: Date;
}

/** Marketplace writes available inside one campus-database transaction. */
export interface MarketplaceTransaction {
  findLike(itemId: string, userId: string): Promise<MarketplaceItemLike | null>;
  saveLike(like: MarketplaceItemLike): Promise<MarketplaceItemLike>;
  deleteLike(likeId: string): Promise<void>;
  adjustLikeCount(itemId: string, delta: number): Promise<number>;
  softDeleteItem(itemId: string, actorId: string): Promise<void>;
}

export interface MarketplaceLikeEntityParams {
  likeId: string;
  campusId: string;
  itemId: string;
  userId: string;
}
