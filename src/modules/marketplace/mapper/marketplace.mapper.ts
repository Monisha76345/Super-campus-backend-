import { ROLES } from "src/core/common/constants/roles";
import { LEGACY_ADMIN_SELLER_ROLE } from "../constants/marketplace.constants";
import { CreateMarketplaceItemReqDto } from "../dto/request/create-marketplace-item.req.dto";
import { MarketplaceItemResDto } from "../dto/response/marketplace-item.res.dto";
import { MarketplaceLikeResDto } from "../dto/response/marketplace-like.res.dto";
import { MarketplaceCategory } from "../entity/enums/marketplace-category.enum";
import { MarketplaceCondition } from "../entity/enums/marketplace-condition.enum";
import { MarketplaceListingType } from "../entity/enums/marketplace-listing-type.enum";
import { MarketplaceStatus } from "../entity/enums/marketplace-status.enum";
import { MarketplaceItem } from "../entity/marketplace-item.model";
import { MarketplaceItemLike } from "../entity/marketplace-like.model";
import { MarketplaceItemEntityParams, MarketplaceLikeEntityParams } from "../types/marketplace.types";

export class MarketplaceMapper {
  static toResponse(row: MarketplaceItem, isLiked = false): MarketplaceItemResDto {
    return {
      id: row.id,
      campusId: row.campusId,
      title: row.title,
      description: row.description,
      price: Number(row.price),
      condition: row.condition,
      category: row.category,
      images: Array.isArray(row.images) ? row.images : [],
      sellerId: row.sellerId,
      sellerName: row.sellerName,
      sellerRole: row.sellerRole,
      listingType:
        row.listingType ||
        (row.sellerRole === ROLES.CAMPUS_ADMIN || row.sellerRole === LEGACY_ADMIN_SELLER_ROLE
          ? MarketplaceListingType.CAMPUS_STORE
          : MarketplaceListingType.BUY_SELL),
      contactPhone: row.contactPhone ?? null,
      contactEmail: row.contactEmail ?? null,
      status: row.status,
      rejectionReason: row.rejectionReason ?? null,
      approvedBy: row.approvedBy ?? null,
      approvedAt: row.approvedAt ?? null,
      likeCount: Number(row.likeCount) || 0,
      isLiked,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  static toLikeResponse(isLiked: boolean, likeCount: number): MarketplaceLikeResDto {
    return { isLiked, likeCount };
  }

  static toEntity(dto: CreateMarketplaceItemReqDto, params: MarketplaceItemEntityParams): MarketplaceItem {
    const item = new MarketplaceItem();
    item.id = params.itemId;
    item.campusId = params.campusId;
    item.title = dto.title.trim();
    item.description = dto.description.trim();
    item.price = Number(dto.price);
    item.condition = dto.condition || MarketplaceCondition.GOOD;
    item.category = dto.category || MarketplaceCategory.UNCATEGORIZED;
    item.images = dto.images && dto.images.length > 0 ? dto.images : [];
    item.sellerId = params.sellerId;
    item.sellerName = params.sellerName;
    item.sellerRole = params.isAdmin ? ROLES.CAMPUS_ADMIN : ROLES.STUDENT;
    // Only administrators may publish items into the Official Campus Store.
    item.listingType = params.isAdmin
      ? dto.listingType || MarketplaceListingType.CAMPUS_STORE
      : MarketplaceListingType.BUY_SELL;
    item.contactPhone = dto.contactPhone?.trim() || null;
    item.contactEmail = dto.contactEmail?.trim() || params.sellerEmail || null;
    item.likeCount = 0;
    item.createdBy = params.sellerId;
    item.updatedBy = params.sellerId;

    if (params.isAdmin) {
      // Admins are auto-approved and immediately visible to everyone
      item.status = MarketplaceStatus.APPROVED;
      item.approvedBy = params.sellerId;
      item.approvedAt = params.approvedAt;
    } else {
      // Students require admin approval before becoming visible to everyone
      item.status = MarketplaceStatus.PENDING_APPROVAL;
      item.approvedBy = null;
      item.approvedAt = null;
    }
    return item;
  }

  static toLikeEntity(params: MarketplaceLikeEntityParams): MarketplaceItemLike {
    const like = new MarketplaceItemLike();
    like.id = params.likeId;
    like.campusId = params.campusId;
    like.itemId = params.itemId;
    like.userId = params.userId;
    return like;
  }
}
