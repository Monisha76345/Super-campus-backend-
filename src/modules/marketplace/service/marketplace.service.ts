import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { getAuditContext } from "src/core/audit/audit-context";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { ModerationTargetType } from "src/modules/moderation/entity/enums/moderation-target-type.enum";
import { ModerationPolicyService } from "src/modules/moderation/service/moderation-policy.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import {
  DEFAULT_REJECTION_REASON,
  DELETE_LISTING_FORBIDDEN_MESSAGE,
  LIKE_DECREMENT,
  LIKE_INCREMENT,
  LISTING_APPROVED_NOTIFICATION_TITLE,
  LISTING_REJECTED_NOTIFICATION_TITLE,
  MARK_SOLD_FORBIDDEN_MESSAGE,
  MARKETPLACE_ITEM_NOT_FOUND_MESSAGE,
  MARKETPLACE_NOTIFICATION_SCREEN,
  MODERATION_FORBIDDEN_MESSAGE,
  REVIEW_QUEUE_FORBIDDEN_MESSAGE,
} from "../constants/marketplace.constants";
import { CreateMarketplaceItemReqDto } from "../dto/request/create-marketplace-item.req.dto";
import { MarketplaceQueryDto } from "../dto/request/marketplace-query.dto";
import { UpdateItemStatusReqDto } from "../dto/request/update-item-status.req.dto";
import { MarketplaceItemResDto } from "../dto/response/marketplace-item.res.dto";
import { MarketplaceLikeResDto } from "../dto/response/marketplace-like.res.dto";
import { MarketplaceStatus } from "../entity/enums/marketplace-status.enum";
import { MarketplaceItem } from "../entity/marketplace-item.model";
import { isMarketplaceAdmin, resolveSellerName } from "../helpers/marketplace-member.helper";
import { MarketplaceMapper } from "../mapper/marketplace.mapper";
import type { MarketplaceModerationTarget } from "../types/marketplace.types";
import { MarketplaceDataService } from "./marketplace-data.service";
import { PaginatedResult } from "src/core/common/types/pagination.types";

@Injectable()
export class MarketplaceService {
  private readonly logger = new Logger(MarketplaceService.name);

  constructor(
    private readonly data: MarketplaceDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
    @Inject(forwardRef(() => ModerationPolicyService)) private readonly moderation: ModerationPolicyService,
  ) {}

  async createItem(
    user: JwtPayload,
    dto: CreateMarketplaceItemReqDto,
  ): Promise<MarketplaceItemResDto> {
    try {
      this.logger.debug(`User ${user.sub} is creating a marketplace listing body=${JSON.stringify(redactSecrets(dto))}`);
      await this.moderation.assertContentClean([dto.title, dto.description]);
      const namespace = this.tenantContext.getTenantId();
      const item = MarketplaceMapper.toEntity(dto, {
        itemId: randomUUID(),
        campusId: namespace,
        sellerId: user.sub,
        sellerName: resolveSellerName(user),
        sellerEmail: user.email,
        isAdmin: isMarketplaceAdmin(user),
        approvedAt: new Date(),
      });

      const saved = await this.data.save(namespace, item);
      return MarketplaceMapper.toResponse(saved, false);
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.createItem userId=${user.sub}`, "Could not create the listing");
    }
  }

  async findAll(
    user: JwtPayload,
    query: MarketplaceQueryDto,
  ): Promise<PaginatedResult<MarketplaceItemResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is browsing marketplace listings query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const excludedSellerIds = await this.moderation.getExcludedUserIds(namespace, user.sub);
      const excludedItemIds = await this.moderation.getReportedTargetIds(
        namespace,
        user.sub,
        ModerationTargetType.MARKETPLACE_ITEM,
      );
      const [items, total] = await this.data.findPage(
        namespace,
        {
          status: MarketplaceStatus.APPROVED,
          category: query.category,
          condition: query.condition,
          search: query.search,
          sellerRole: query.sellerRole,
          listingType: query.listingType,
          excludedSellerIds,
          excludedItemIds,
        },
        toPageWindow(query),
      );
      return paginated(await this.toResponsesWithLikes(namespace, user.sub, items), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.findAll userId=${user.sub}`, "Could not load the listings");
    }
  }

  async findMyItems(user: JwtPayload, query: PaginationQueryDto): Promise<PaginatedResult<MarketplaceItemResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is listing their own marketplace items query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [items, total] = await this.data.findMyItemsPage(namespace, user.sub, toPageWindow(query));
      return paginated(await this.toResponsesWithLikes(namespace, user.sub, items), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.findMyItems userId=${user.sub}`, "Could not load your listings");
    }
  }

  async findPending(user: JwtPayload, query: PaginationQueryDto): Promise<PaginatedResult<MarketplaceItemResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is loading the marketplace review queue query=${JSON.stringify(redactSecrets(query))}`);
      if (!isMarketplaceAdmin(user)) {
        throw new HttpException(REVIEW_QUEUE_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }
      const namespace = this.tenantContext.getTenantId();
      const [items, total] = await this.data.findPendingPage(namespace, toPageWindow(query));
      return paginated(await this.toResponsesWithLikes(namespace, user.sub, items), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.findPending userId=${user.sub}`, "Could not load the review queue");
    }
  }

  async findById(user: JwtPayload, id: string): Promise<MarketplaceItemResDto> {
    try {
      this.logger.debug(`User ${user.sub} is loading marketplace item ${id}`);
      const namespace = this.tenantContext.getTenantId();
      const item = await this.requireItem(namespace, id);
      if (item.sellerId !== user.sub) {
        await this.moderation.assertNotBlocked(namespace, user.sub, item.sellerId);
      }
      const like = await this.data.findLike(namespace, id, user.sub);
      return MarketplaceMapper.toResponse(item, !!like);
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.findById itemId=${id} userId=${user.sub}`, "Could not load the listing");
    }
  }

  async updateStatus(
    user: JwtPayload,
    id: string,
    dto: UpdateItemStatusReqDto,
  ): Promise<MarketplaceItemResDto> {
    try {
      this.logger.debug(
        `User ${user.sub} is updating status of marketplace item ${id} body=${JSON.stringify(redactSecrets(dto))}`,
      );
      const namespace = this.tenantContext.getTenantId();
      const item = await this.requireItem(namespace, id);

      const isAdmin = isMarketplaceAdmin(user);
      const isSeller = item.sellerId === user.sub;

      if (
        dto.status === MarketplaceStatus.APPROVED ||
        dto.status === MarketplaceStatus.REJECTED
      ) {
        if (!isAdmin) {
          throw new HttpException(MODERATION_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
        }
        item.status = dto.status;
        item.approvedBy = user.sub;
        item.approvedAt = new Date();
        if (dto.status === MarketplaceStatus.REJECTED) {
          item.rejectionReason = dto.rejectionReason?.trim() || DEFAULT_REJECTION_REASON;
        } else {
          item.rejectionReason = null;
        }
      } else if (dto.status === MarketplaceStatus.SOLD) {
        if (!isAdmin && !isSeller) {
          throw new HttpException(MARK_SOLD_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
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
          title: approved ? LISTING_APPROVED_NOTIFICATION_TITLE : LISTING_REJECTED_NOTIFICATION_TITLE,
          body: approved
            ? `Your listing "${saved.title}" is now live`
            : `Your listing "${saved.title}" was rejected`,
          actorId: user.sub,
          data: { screen: MARKETPLACE_NOTIFICATION_SCREEN, itemId: saved.id },
        });
      }

      const like = await this.data.findLike(namespace, id, user.sub);
      return MarketplaceMapper.toResponse(saved, !!like);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.updateStatus itemId=${id} userId=${user.sub}`,
        "Could not update the listing status",
      );
    }
  }

  async toggleLike(user: JwtPayload, itemId: string): Promise<MarketplaceLikeResDto> {
    try {
      this.logger.debug(`User ${user.sub} is toggling like on marketplace item ${itemId}`);
      const namespace = this.tenantContext.getTenantId();
      const item = await this.requireItem(namespace, itemId);
      await this.moderation.assertNotBlocked(namespace, user.sub, item.sellerId);

      return await this.data.transaction(namespace, async (tx) => {
        const existingLike = await tx.findLike(itemId, user.sub);

        if (existingLike) {
          await tx.deleteLike(existingLike.id);
          const updatedCount = await tx.adjustLikeCount(itemId, LIKE_DECREMENT);
          return MarketplaceMapper.toLikeResponse(false, updatedCount);
        }

        const newLike = MarketplaceMapper.toLikeEntity({
          likeId: randomUUID(),
          campusId: namespace,
          itemId,
          userId: user.sub,
        });
        await tx.saveLike(newLike);
        const updatedCount = await tx.adjustLikeCount(itemId, LIKE_INCREMENT);
        return MarketplaceMapper.toLikeResponse(true, updatedCount);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.toggleLike itemId=${itemId} userId=${user.sub}`, "Could not update your like");
    }
  }

  async deleteItem(user: JwtPayload, id: string): Promise<void> {
    try {
      this.logger.debug(`User ${user.sub} is deleting marketplace item ${id}`);
      const namespace = this.tenantContext.getTenantId();
      const item = await this.requireItem(namespace, id);

      const isAdmin = isMarketplaceAdmin(user);
      const isSeller = item.sellerId === user.sub;
      if (!isAdmin && !isSeller) {
        throw new HttpException(DELETE_LISTING_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }

      const actorId = getAuditContext().userId ?? user.sub;
      await this.data.transaction(namespace, (tx) => tx.softDeleteItem(id, actorId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.deleteItem itemId=${id} userId=${user.sub}`, "Could not delete the listing");
    }
  }

  private async requireItem(namespace: string, id: string): Promise<MarketplaceItem> {
    try {
      this.logger.debug(`Requiring marketplace item ${id} namespace=${namespace}`);
      const item = await this.data.findById(namespace, id);
      if (!item) {
        throw new HttpException(MARKETPLACE_ITEM_NOT_FOUND_MESSAGE, HttpStatus.NOT_FOUND);
      }
      return item;
    } catch (error) {
      rethrowServiceError(error, this.logger, `MarketplaceService.requireItem itemId=${id}`, "Could not load the listing");
    }
  }

  private async toResponsesWithLikes(
    namespace: string,
    userId: string,
    items: MarketplaceItem[],
  ): Promise<MarketplaceItemResDto[]> {
    try {
      this.logger.debug(`Mapping ${items.length} marketplace items with likes for user ${userId} namespace=${namespace}`);
      const itemIds = items.map((item) => item.id);
      const userLikes = await this.data.getUserLikedItemIds(namespace, userId, itemIds);
      return items.map((item) => MarketplaceMapper.toResponse(item, userLikes.has(item.id)));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.toResponsesWithLikes userId=${userId}`,
        "Could not load the listings",
      );
    }
  }

  async getItemForModeration(namespace: string, itemId: string): Promise<MarketplaceModerationTarget> {
    try {
      this.logger.debug(`Loading marketplace item ${itemId} for moderation in namespace ${namespace}`);
      const item = await this.data.findById(namespace, itemId);
      if (!item || item.status === MarketplaceStatus.REJECTED) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: item.sellerId,
        parentTargetId: null,
        contentSnapshot: `${item.title}: ${item.description}`,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.getItemForModeration itemId=${itemId}`,
        "Could not inspect the listing",
      );
    }
  }

  async removeItemForModeration(
    namespace: string,
    itemId: string,
    actorId: string,
    reason?: string,
  ): Promise<boolean> {
    try {
      this.logger.debug(`Moderator ${actorId} removing marketplace item ${itemId} in namespace ${namespace}`);
      const item = await this.data.findById(namespace, itemId);
      if (!item) return false;
      item.status = MarketplaceStatus.REJECTED;
      item.rejectionReason = reason?.trim() || DEFAULT_REJECTION_REASON;
      item.updatedBy = actorId;
      await this.data.save(namespace, item);
      await this.data.transaction(namespace, (tx) => tx.softDeleteItem(itemId, actorId));
      return true;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `MarketplaceService.removeItemForModeration itemId=${itemId}`,
        "Could not remove the listing",
      );
    }
  }
}
