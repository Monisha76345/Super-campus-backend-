import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { MarketplaceCondition } from "../entity/enums/marketplace-condition.enum";
import { MarketplaceStatus } from "../entity/enums/marketplace-status.enum";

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

export interface MarketplaceLikeEntityParams {
  likeId: string;
  campusId: string;
  itemId: string;
  userId: string;
}
