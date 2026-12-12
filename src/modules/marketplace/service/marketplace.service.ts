import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { randomUUID } from "crypto";
import { ROLES } from "src/core/common/constants/roles";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { CreateMarketplaceItemReqDto } from "../dto/request/create-marketplace-item.req.dto";
import { MarketplaceQueryDto } from "../dto/request/marketplace-query.dto";
import { UpdateItemStatusReqDto } from "../dto/request/update-item-status.req.dto";
import { MarketplaceItemResDto } from "../dto/response/marketplace-item.res.dto";
import { MarketplaceLikeResDto } from "../dto/response/marketplace-like.res.dto";
import { MarketplaceCategory } from "../entity/enums/marketplace-category.enum";
import { MarketplaceCondition } from "../entity/enums/marketplace-condition.enum";
import { MarketplaceStatus } from "../entity/enums/marketplace-status.enum";
import { MarketplaceItem } from "../entity/marketplace-item.model";
import { MarketplaceItemLike } from "../entity/marketplace-like.model";
import { MarketplaceMapper } from "../mapper/marketplace.mapper";
import { MarketplaceDataService } from "./marketplace-data.service";

@Injectable()
export class MarketplaceService {
  private readonly logger = new Logger(MarketplaceService.name);

  constructor(
    private readonly data: MarketplaceDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
  ) {}

  private checkIsAdmin(user: JwtPayload): boolean {
    const roles: string[] = Array.isArray(user.roles)
      ? [...user.roles]
      : typeof (user as any).role === "string"
        ? [(user as any).role]
        : [];
    if (typeof (user as any).role === "string" && !roles.includes((user as any).role)) {
      roles.push((user as any).role);
    }
    return roles.some((r) => {
      const lower = String(r).toLowerCase().trim();
      return (
        lower === "admin" ||
        lower === "campus_admin" ||
        lower === "campus-admin" ||
        lower === "superadmin" ||
        lower === "super_admin" ||
        lower === "warden" ||
        r === ROLES.CAMPUS_ADMIN ||
        r === ROLES.SUPER_ADMIN
      );
    });
  }

  async createItem(
    user: JwtPayload,
    dto: CreateMarketplaceItemReqDto,
  ): Promise<MarketplaceItemResDto> {
    try {
      this.logger.debug(`createItem userId=${user.sub}`);
      const namespace = this.tenantContext.getTenantId();
    const itemId = randomUUID();
    const isAdmin = this.checkIsAdmin(user);

    const item = new MarketplaceItem();
    item.id = itemId;
    item.campusId = namespace;
    item.title = dto.title.trim();
    item.description = dto.description.trim();
    item.price = Number(dto.price);
    item.condition = dto.condition || MarketplaceCondition.GOOD;
    item.category = dto.category || MarketplaceCategory.UNCATEGORIZED;
    item.images = dto.images && dto.images.length > 0 ? dto.images : [];
    item.sellerId = user.sub;
    item.sellerName =
      (user as any).name ||
      (user as any).fullName ||
      user.email?.split("@")[0] ||
      "Campus Member";
    item.sellerRole = isAdmin ? "CAMPUS_ADMIN" : "STUDENT";
    item.listingType = dto.listingType || (isAdmin ? "CAMPUS_STORE" : "BUY_SELL");
    item.contactPhone = dto.contactPhone?.trim() || null;
    item.contactEmail = dto.contactEmail?.trim() || user.email || null;
    item.likeCount = 0;
    item.createdBy = user.sub;
    item.updatedBy = user.sub;

    if (isAdmin) {
      // Admins are auto-approved and immediately visible to everyone
      item.status = MarketplaceStatus.APPROVED;
      item.approvedBy = user.sub;
      item.approvedAt = new Date();
    } else {
      // Students require admin approval before becoming visible to everyone
      item.status = MarketplaceStatus.PENDING_APPROVAL;
      item.approvedBy = null;
      item.approvedAt = null;
    }

    const saved = await this.data.save(namespace, item);
    return MarketplaceMapper.toResponse(saved, false);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.createItem userId=${user.sub}`,
        "Could not create the marketplace listing",
      );
    }
  }

  async findAll(
    user: JwtPayload,
    query: MarketplaceQueryDto,
  ): Promise<MarketplaceItemResDto[]> {
    try {
      this.logger.debug(`findAll userId=${user.sub}`);
      const namespace = this.tenantContext.getTenantId();
    const items = await this.data.findAll(namespace, {
      status: MarketplaceStatus.APPROVED,
      category: query.category,
      condition: query.condition,
      search: query.search,
      sellerRole: query.sellerRole,
      listingType: query.listingType,
    });

    const itemIds = items.map((i) => i.id);
    const userLikes = await this.data.getUserLikedItemIds(namespace, user.sub, itemIds);

    return items.map((item) =>
      MarketplaceMapper.toResponse(item, userLikes.has(item.id)),
    );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.findAll userId=${user.sub}`,
        "Could not load marketplace listings",
      );
    }
  }

  async findMyItems(user: JwtPayload): Promise<MarketplaceItemResDto[]> {
    try {
      this.logger.debug(`findMyItems userId=${user.sub}`);
      const namespace = this.tenantContext.getTenantId();
    const items = await this.data.findMyItems(namespace, user.sub);

    const itemIds = items.map((i) => i.id);
    const userLikes = await this.data.getUserLikedItemIds(namespace, user.sub, itemIds);

    return items.map((item) =>
      MarketplaceMapper.toResponse(item, userLikes.has(item.id)),
    );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.findMyItems userId=${user.sub}`,
        "Could not load your marketplace listings",
      );
    }
  }

  async findPending(user: JwtPayload): Promise<MarketplaceItemResDto[]> {
    try {
      this.logger.debug(`findPending userId=${user.sub}`);
      if (!this.checkIsAdmin(user)) {
        throw new HttpException(
          "Only campus administrators can access the review queue",
          HttpStatus.FORBIDDEN,
        );
      }
      const namespace = this.tenantContext.getTenantId();
    const items = await this.data.findPending(namespace);

    const itemIds = items.map((i) => i.id);
    const userLikes = await this.data.getUserLikedItemIds(namespace, user.sub, itemIds);

    return items.map((item) =>
      MarketplaceMapper.toResponse(item, userLikes.has(item.id)),
    );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.findPending userId=${user.sub}`,
        "Could not load pending marketplace listings",
      );
    }
  }

  async findById(user: JwtPayload, id: string): Promise<MarketplaceItemResDto> {
    try {
      this.logger.debug(`findById userId=${user.sub} id=${id}`);
      const namespace = this.tenantContext.getTenantId();
      const item = await this.data.findById(namespace, id);
      if (!item) {
        throw new HttpException("Marketplace item not found", HttpStatus.NOT_FOUND);
      }

      const like = await this.data.findLike(namespace, id, user.sub);
      return MarketplaceMapper.toResponse(item, !!like);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.findById userId=${user.sub} id=${id}`,
        "Could not load the marketplace listing",
      );
    }
  }

  async updateStatus(
    user: JwtPayload,
    id: string,
    dto: UpdateItemStatusReqDto,
  ): Promise<MarketplaceItemResDto> {
    try {
      this.logger.debug(`updateStatus userId=${user.sub} id=${id}`);
      const namespace = this.tenantContext.getTenantId();
      const item = await this.data.findById(namespace, id);
      if (!item) {
        throw new HttpException("Marketplace item not found", HttpStatus.NOT_FOUND);
      }

      const isAdmin = this.checkIsAdmin(user);
    const isSeller = item.sellerId === user.sub;

    if (
      dto.status === MarketplaceStatus.APPROVED ||
      dto.status === MarketplaceStatus.REJECTED
    ) {
      if (!isAdmin) {
        throw new HttpException(
          "Only administrators can approve or reject listings",
          HttpStatus.FORBIDDEN,
        );
      }
      item.status = dto.status;
      item.approvedBy = user.sub;
      item.approvedAt = new Date();
      if (dto.status === MarketplaceStatus.REJECTED) {
        item.rejectionReason = dto.rejectionReason?.trim() || "Item does not meet marketplace standards";
      } else {
        item.rejectionReason = null;
      }
    } else if (dto.status === MarketplaceStatus.SOLD) {
      if (!isAdmin && !isSeller) {
        throw new HttpException(
          "Only the seller or administrator can mark this item as sold",
          HttpStatus.FORBIDDEN,
        );
      }
      item.status = MarketplaceStatus.SOLD;
    } else {
      item.status = dto.status;
    }

    item.updatedBy = user.sub;
    const saved = await this.data.save(namespace, item);

    if (
      (saved.status === MarketplaceStatus.APPROVED || saved.status === MarketplaceStatus.REJECTED) &&
      saved.sellerId !== user.sub
    ) {
      const approved = saved.status === MarketplaceStatus.APPROVED;
      void this.notifications.notify({
        userIds: [saved.sellerId],
        category: NotificationCategory.MARKETPLACE,
        type: approved
          ? NotificationType.MARKETPLACE_LISTING_APPROVED
          : NotificationType.MARKETPLACE_LISTING_REJECTED,
        title: approved ? "Listing approved" : "Listing rejected",
        body: approved
          ? `Your listing "${saved.title}" is now live`
          : `Your listing "${saved.title}" was rejected`,
        actorId: user.sub,
        data: { screen: "marketplace", itemId: saved.id },
      });
    }

    const like = await this.data.findLike(namespace, id, user.sub);
    return MarketplaceMapper.toResponse(saved, !!like);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.updateStatus userId=${user.sub} id=${id}`,
        "Could not update the marketplace listing status",
      );
    }
  }

  async toggleLike(user: JwtPayload, itemId: string): Promise<MarketplaceLikeResDto> {
    try {
      this.logger.debug(`toggleLike userId=${user.sub} itemId=${itemId}`);
      const namespace = this.tenantContext.getTenantId();
      const item = await this.data.findById(namespace, itemId);
      if (!item) {
        throw new HttpException("Marketplace item not found", HttpStatus.NOT_FOUND);
      }

    const existingLike = await this.data.findLike(namespace, itemId, user.sub);

    if (existingLike) {
      await this.data.deleteLike(namespace, existingLike.id);
      const updatedCount = await this.data.adjustLikeCount(namespace, itemId, -1);
      return { isLiked: false, likeCount: updatedCount };
    } else {
      const newLike = new MarketplaceItemLike();
      newLike.id = randomUUID();
      newLike.campusId = namespace;
      newLike.itemId = itemId;
      newLike.userId = user.sub;
      await this.data.saveLike(namespace, newLike);
      const updatedCount = await this.data.adjustLikeCount(namespace, itemId, 1);
      return { isLiked: true, likeCount: updatedCount };
    }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.toggleLike userId=${user.sub} itemId=${itemId}`,
        "Could not update the like on this listing",
      );
    }
  }

  async deleteItem(user: JwtPayload, id: string): Promise<void> {
    try {
      this.logger.debug(`deleteItem userId=${user.sub} id=${id}`);
      const namespace = this.tenantContext.getTenantId();
      const item = await this.data.findById(namespace, id);
      if (!item) {
        throw new HttpException("Marketplace item not found", HttpStatus.NOT_FOUND);
      }

      const isAdmin = this.checkIsAdmin(user);
      const isSeller = item.sellerId === user.sub;
      if (!isAdmin && !isSeller) {
        throw new HttpException(
          "You do not have permission to delete this listing",
          HttpStatus.FORBIDDEN,
        );
      }

      await this.data.softDelete(namespace, id, user.sub);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.deleteItem userId=${user.sub} id=${id}`,
        "Could not delete the marketplace listing",
      );
    }
  }
}
