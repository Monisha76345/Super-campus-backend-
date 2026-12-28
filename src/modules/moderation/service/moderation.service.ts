import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { getAuditContext } from "src/core/audit/audit-context";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PaginatedResult } from "src/core/common/types/pagination.types";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { ChatService } from "src/modules/chat/service/chat.service";
import { CommunityStoryService } from "src/modules/community/service/community-story.service";
import { CommunityService } from "src/modules/community/service/community.service";
import { ConnectService } from "src/modules/connect/service/connect.service";
import { MarketplaceService } from "src/modules/marketplace/service/marketplace.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { ProjectService } from "src/modules/project/service/project.service";
import { UserDirectoryService } from "src/modules/user/service/user-directory.service";
import { UserService } from "src/modules/user/service/user.service";
import type { UserDirectoryProfile } from "src/modules/user/types/user-directory.types";
import {
  CONTENT_REMOVABLE_TARGETS,
  MODERATION_ADMIN_ROLES,
  MODERATION_MESSAGES,
  MODERATION_NOTIFICATION_SCREEN,
  MODERATION_REPORT_NOTIFICATION_TITLE,
  REPORT_REASON_LABELS,
  TERMINAL_REPORT_STATUSES,
} from "../constants/moderation.constants";
import { BlockUserReqDto } from "../dto/request/block-user.req.dto";
import { CreateModerationReportReqDto } from "../dto/request/create-moderation-report.req.dto";
import { ModerationReportQueryDto } from "../dto/request/moderation-report-query.req.dto";
import { ResolveModerationReportReqDto } from "../dto/request/resolve-moderation-report.req.dto";
import { ModerationReportResDto } from "../dto/response/moderation-report.res.dto";
import { UnblockUserResDto } from "../dto/response/unblock-user.res.dto";
import { UserBlockResDto } from "../dto/response/user-block.res.dto";
import { ModerationAction } from "../entity/enums/moderation-action.enum";
import { ModerationReportStatus } from "../entity/enums/moderation-report-status.enum";
import { ModerationTargetType } from "../entity/enums/moderation-target-type.enum";
import { ModerationReport } from "../entity/moderation-report.model";
import { UserBlock } from "../entity/user-block.model";
import { isModerationAdmin, mergeUniqueUserIds } from "../helpers/moderation.helper";
import { ModerationMapper } from "../mapper/moderation.mapper";
import type { ModerationTargetSummary } from "../types/moderation.types";
import { ModerationDataService } from "./moderation-data.service";

@Injectable()
export class ModerationService {
  private readonly logger = new Logger(ModerationService.name);

  constructor(
    private readonly data: ModerationDataService,
    private readonly tenantContext: TenantContextService,
    private readonly userDirectory: UserDirectoryService,
    private readonly users: UserService,
    private readonly notifications: NotificationService,
    @Inject(forwardRef(() => CommunityService)) private readonly community: CommunityService,
    @Inject(forwardRef(() => CommunityStoryService)) private readonly stories: CommunityStoryService,
    @Inject(forwardRef(() => ChatService)) private readonly chat: ChatService,
    @Inject(forwardRef(() => ConnectService)) private readonly connect: ConnectService,
    @Inject(forwardRef(() => MarketplaceService)) private readonly marketplace: MarketplaceService,
    @Inject(forwardRef(() => ProjectService)) private readonly projects: ProjectService,
  ) {}

  async createReport(user: JwtPayload, dto: CreateModerationReportReqDto): Promise<ModerationReportResDto> {
    try {
      this.logger.debug(`User ${user.sub} is submitting a moderation report body=${JSON.stringify(redactSecrets(dto))}`);
      const namespace = this.tenantContext.getTenantId();
      const targetId = dto.targetId.trim();

      if (dto.targetType === ModerationTargetType.USER && targetId === user.sub) {
        throw new HttpException(MODERATION_MESSAGES.CANNOT_REPORT_SELF, HttpStatus.BAD_REQUEST);
      }

      const target = await this.resolveModerationTarget(namespace, dto, user.sub);
      if (!target.exists) {
        throw new HttpException(MODERATION_MESSAGES.TARGET_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      if (target.targetAuthorId && target.targetAuthorId === user.sub) {
        throw new HttpException(MODERATION_MESSAGES.CANNOT_REPORT_SELF, HttpStatus.BAD_REQUEST);
      }

      const existing = await this.data.findOpenReportByReporterAndTarget(
        namespace,
        user.sub,
        dto.targetType,
        targetId,
      );
      if (existing) {
        throw new HttpException(MODERATION_MESSAGES.ALREADY_REPORTED, HttpStatus.CONFLICT);
      }

      const report = ModerationMapper.toNewReportEntity(randomUUID(), namespace, user.sub, dto, target);
      const saved = await this.data.saveReport(namespace, report);

      if (dto.blockUser && target.targetAuthorId && target.targetAuthorId !== user.sub) {
        await this.ensureUserBlockedBestEffort(namespace, user.sub, target.targetAuthorId);
      }

      void this.notifyAdminsOfReport(saved);
      this.logger.log(`Created moderation report ${saved.id} (${saved.targetType}:${saved.targetId}) by ${user.sub}`);

      const profiles = await this.loadProfilesMap(namespace, [saved.reporterId, saved.targetAuthorId ?? ""]);
      return ModerationMapper.toReportResponse(saved, profiles);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ModerationService.createReport userId=${user.sub}`, "Could not submit the report");
    }
  }

  async listMyReports(user: JwtPayload, query: PaginationQueryDto): Promise<PaginatedResult<ModerationReportResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is listing their moderation reports query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [rows, total] = await this.data.findReportsPage(
        namespace,
        { reporterId: user.sub },
        toPageWindow(query),
      );
      const profiles = await this.loadProfilesForReports(namespace, rows);
      return paginated(
        rows.map((report) => ModerationMapper.toReportResponse(report, profiles)),
        { page: query.page, limit: query.limit, total },
      );
    } catch (error) {
      rethrowServiceError(error, this.logger, `ModerationService.listMyReports userId=${user.sub}`, "Could not load your reports");
    }
  }

  async listReports(user: JwtPayload, query: ModerationReportQueryDto): Promise<PaginatedResult<ModerationReportResDto>> {
    try {
      this.logger.debug(`Admin ${user.sub} is listing moderation reports query=${JSON.stringify(redactSecrets(query))}`);
      if (!isModerationAdmin(user.roles)) {
        throw new HttpException(MODERATION_MESSAGES.ADMIN_ONLY, HttpStatus.FORBIDDEN);
      }
      const namespace = this.tenantContext.getTenantId();
      const [rows, total] = await this.data.findReportsPage(
        namespace,
        { status: query.status, targetType: query.targetType },
        toPageWindow(query),
      );
      const profiles = await this.loadProfilesForReports(namespace, rows);
      return paginated(
        rows.map((report) => ModerationMapper.toReportResponse(report, profiles)),
        { page: query.page, limit: query.limit, total },
      );
    } catch (error) {
      rethrowServiceError(error, this.logger, `ModerationService.listReports userId=${user.sub}`, "Could not load moderation reports");
    }
  }

  async resolveReport(
    user: JwtPayload,
    reportId: string,
    dto: ResolveModerationReportReqDto,
  ): Promise<ModerationReportResDto> {
    try {
      this.logger.debug(
        `Admin ${user.sub} is resolving moderation report ${reportId} body=${JSON.stringify(redactSecrets(dto))}`,
      );
      if (!isModerationAdmin(user.roles)) {
        throw new HttpException(MODERATION_MESSAGES.ADMIN_ONLY, HttpStatus.FORBIDDEN);
      }
      if (!TERMINAL_REPORT_STATUSES.includes(dto.status)) {
        throw new HttpException(MODERATION_MESSAGES.INVALID_RESOLUTION_STATUS, HttpStatus.BAD_REQUEST);
      }

      const namespace = this.tenantContext.getTenantId();
      const report = await this.data.findReportById(namespace, reportId);
      if (!report) {
        throw new HttpException(MODERATION_MESSAGES.REPORT_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      const actionTaken = dto.actionTaken ?? report.actionTaken;
      const actorId = getAuditContext().userId ?? user.sub;

      if (actionTaken === ModerationAction.CONTENT_REMOVED) {
        if (!CONTENT_REMOVABLE_TARGETS.includes(report.targetType)) {
          throw new HttpException(MODERATION_MESSAGES.USER_CONTENT_CANNOT_REMOVE, HttpStatus.BAD_REQUEST);
        }
        await this.removeReportedContent(namespace, report, actorId, dto.resolutionNotes);
      } else if (actionTaken === ModerationAction.USER_SUSPENDED) {
        const offenderId =
          report.targetType === ModerationTargetType.USER ? report.targetId : report.targetAuthorId;
        if (offenderId) {
          if (offenderId === user.sub) {
            throw new HttpException(MODERATION_MESSAGES.CANNOT_SUSPEND_SELF, HttpStatus.BAD_REQUEST);
          }
          await this.users.suspendAccountForModeration(namespace, offenderId, actorId);
        }
      }

      report.status = dto.status;
      report.actionTaken = actionTaken;
      report.reviewedBy = actorId;
      report.reviewedAt = new Date();
      report.resolutionNotes = dto.resolutionNotes?.trim() || report.resolutionNotes;
      report.updatedBy = actorId;

      const saved = await this.data.saveReport(namespace, report);
      this.logger.log(
        `Resolved moderation report ${saved.id} status=${saved.status} action=${saved.actionTaken} by ${actorId}`,
      );

      const profiles = await this.loadProfilesMap(namespace, [saved.reporterId, saved.targetAuthorId ?? ""]);
      return ModerationMapper.toReportResponse(saved, profiles);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.resolveReport reportId=${reportId} userId=${user.sub}`,
        "Could not resolve the moderation report",
      );
    }
  }

  async blockUser(user: JwtPayload, dto: BlockUserReqDto): Promise<UserBlockResDto> {
    try {
      this.logger.debug(`User ${user.sub} is blocking user body=${JSON.stringify(redactSecrets(dto))}`);
      const namespace = this.tenantContext.getTenantId();
      const targetUserId = dto.blockedUserId.trim();

      if (targetUserId === user.sub) {
        throw new HttpException(MODERATION_MESSAGES.CANNOT_BLOCK_SELF, HttpStatus.BAD_REQUEST);
      }

      const targetProfiles = await this.userDirectory.findUserDirectoryProfiles(namespace, [targetUserId]);
      const targetProfile = targetProfiles.find((profile) => profile.userId === targetUserId);
      if (!targetProfile) {
        throw new HttpException(MODERATION_MESSAGES.BLOCK_TARGET_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      const actorId = getAuditContext().userId ?? user.sub;
      const saved = await this.saveOrRestoreBlock(namespace, user.sub, targetUserId, dto, actorId);
      this.logger.log(`User ${user.sub} blocked user ${targetUserId} on ${namespace}`);
      return ModerationMapper.toBlockResponse(saved, targetProfile);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ModerationService.blockUser userId=${user.sub}`, "Could not block the user");
    }
  }

  async unblockUser(user: JwtPayload, blockedUserId: string): Promise<UnblockUserResDto> {
    try {
      this.logger.debug(`User ${user.sub} is unblocking user ${blockedUserId}`);
      const namespace = this.tenantContext.getTenantId();
      const active = await this.data.findActiveBlockByPair(namespace, user.sub, blockedUserId.trim());
      if (!active) {
        throw new HttpException(MODERATION_MESSAGES.BLOCK_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      const actorId = getAuditContext().userId ?? user.sub;
      await this.data.softDeleteBlock(namespace, active.id, actorId);
      this.logger.log(`User ${user.sub} unblocked user ${blockedUserId} on ${namespace}`);
      return { unblocked: true };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.unblockUser userId=${user.sub} blockedUserId=${blockedUserId}`,
        "Could not unblock the user",
      );
    }
  }

  async listBlockedUsers(user: JwtPayload, query: PaginationQueryDto): Promise<PaginatedResult<UserBlockResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is listing blocked users query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [blocks, total] = await this.data.findBlockedByUserPage(namespace, user.sub, toPageWindow(query));
      const profiles = await this.loadProfilesMap(
        namespace,
        blocks.map((block) => block.blockedUserId),
      );
      return paginated(
        blocks.map((block) => ModerationMapper.toBlockResponse(block, profiles.get(block.blockedUserId))),
        { page: query.page, limit: query.limit, total },
      );
    } catch (error) {
      rethrowServiceError(error, this.logger, `ModerationService.listBlockedUsers userId=${user.sub}`, "Could not load blocked users");
    }
  }

  private async saveOrRestoreBlock(
    namespace: string,
    blockerId: string,
    blockedUserId: string,
    dto: BlockUserReqDto,
    actorId: string,
  ): Promise<UserBlock> {
    try {
      this.logger.debug(`Saving or restoring block ${blockerId} -> ${blockedUserId} in namespace ${namespace}`);
      return await this.data.transaction(namespace, async (tx) => {
        const existing = await tx.findBlockByPairIncludingDeleted(namespace, blockerId, blockedUserId);
        if (existing) {
          existing.deletedAt = null;
          existing.deletedBy = null;
          existing.reason = dto.reason?.trim() || existing.reason;
          existing.updatedBy = actorId;
          return await tx.saveBlock(existing);
        }
        const created = ModerationMapper.toNewBlockEntity(randomUUID(), namespace, blockerId, dto);
        return await tx.saveBlock(created);
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.saveOrRestoreBlock blockerId=${blockerId} blockedUserId=${blockedUserId}`,
        "Could not block the user",
      );
    }
  }

  private async ensureUserBlockedBestEffort(namespace: string, blockerId: string, targetAuthorId: string): Promise<void> {
    try {
      this.logger.debug(`Auto-blocking target author ${targetAuthorId} for reporter ${blockerId}`);
      try {
        await this.saveOrRestoreBlock(
          namespace,
          blockerId,
          targetAuthorId,
          { blockedUserId: targetAuthorId },
          blockerId,
        );
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Auto-block for user ${targetAuthorId} failed; report is still saved: ${reason}`);
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.ensureUserBlockedBestEffort blockerId=${blockerId}`,
        "Could not block the reported author",
      );
    }
  }

  private async resolveModerationTarget(
    namespace: string,
    dto: CreateModerationReportReqDto,
    callerId: string,
  ): Promise<ModerationTargetSummary> {
    try {
      const targetId = dto.targetId.trim();
      const parentTargetId = dto.parentTargetId?.trim();
      this.logger.debug(`Resolving moderation target ${dto.targetType}:${targetId} in namespace ${namespace}`);

      switch (dto.targetType) {
        case ModerationTargetType.POST:
          return await this.community.getPostForModeration(namespace, targetId);
        case ModerationTargetType.COMMENT:
          return await this.community.getCommentForModeration(namespace, targetId, parentTargetId);
        case ModerationTargetType.STORY:
          return await this.stories.getStoryForModeration(namespace, targetId);
        case ModerationTargetType.CHAT_MESSAGE:
          return await this.chat.getMessageForModeration(namespace, targetId, callerId);
        case ModerationTargetType.CLUB:
          return await this.connect.getClubForModeration(namespace, targetId);
        case ModerationTargetType.EVENT:
          return await this.connect.getEventForModeration(namespace, targetId);
        case ModerationTargetType.OPPORTUNITY:
          return await this.connect.getOpportunityForModeration(namespace, targetId);
        case ModerationTargetType.MARKETPLACE_ITEM:
          return await this.marketplace.getItemForModeration(namespace, targetId);
        case ModerationTargetType.PROJECT:
          return await this.projects.getProjectForModeration(namespace, targetId);
        case ModerationTargetType.USER:
          return await this.resolveUserTarget(namespace, targetId);
        default:
          return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.resolveModerationTarget targetType=${dto.targetType} targetId=${dto.targetId}`,
        "Could not locate the reported item",
      );
    }
  }

  private async resolveUserTarget(namespace: string, userId: string): Promise<ModerationTargetSummary> {
    try {
      this.logger.debug(`Resolving USER moderation target ${userId} in namespace ${namespace}`);
      const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, [userId]);
      const profile = profiles.find((item) => item.userId === userId);
      if (!profile) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: profile.userId,
        parentTargetId: null,
        contentSnapshot: profile.directory?.fullName ?? profile.loginId,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.resolveUserTarget userId=${userId}`,
        "Could not locate the reported user",
      );
    }
  }

  private async removeReportedContent(
    namespace: string,
    report: ModerationReport,
    actorId: string,
    resolutionNotes?: string,
  ): Promise<void> {
    try {
      this.logger.debug(
        `Removing reported content ${report.targetType}:${report.targetId} by moderator ${actorId}`,
      );
      switch (report.targetType) {
        case ModerationTargetType.POST:
          await this.community.removePostForModeration(namespace, report.targetId, actorId);
          break;
        case ModerationTargetType.COMMENT:
          await this.community.removeCommentForModeration(
            namespace,
            report.targetId,
            actorId,
            report.parentTargetId ?? undefined,
          );
          break;
        case ModerationTargetType.STORY:
          await this.stories.removeStoryForModeration(namespace, report.targetId, actorId);
          break;
        case ModerationTargetType.CHAT_MESSAGE:
          await this.chat.removeMessageForModeration(namespace, report.targetId, actorId);
          break;
        case ModerationTargetType.CLUB:
          await this.connect.removeClubForModeration(namespace, report.targetId);
          break;
        case ModerationTargetType.EVENT:
          await this.connect.removeEventForModeration(namespace, report.targetId);
          break;
        case ModerationTargetType.OPPORTUNITY:
          await this.connect.removeOpportunityForModeration(namespace, report.targetId);
          break;
        case ModerationTargetType.MARKETPLACE_ITEM:
          await this.marketplace.removeItemForModeration(
            namespace,
            report.targetId,
            actorId,
            resolutionNotes,
          );
          break;
        case ModerationTargetType.PROJECT:
          await this.projects.removeProjectForModeration(namespace, report.targetId, actorId);
          break;
        default:
          break;
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.removeReportedContent reportId=${report.id}`,
        "Could not remove the reported content",
      );
    }
  }

  private async notifyAdminsOfReport(report: ModerationReport): Promise<void> {
    try {
      this.logger.debug(`Notifying campus admins about moderation report ${report.id}`);
      const reasonLabel = REPORT_REASON_LABELS[report.reason] ?? report.reason.toLowerCase();
      await this.notifications.notifyRoles(MODERATION_ADMIN_ROLES, {
        category: NotificationCategory.CAMPUS,
        type: NotificationType.MODERATION_REPORT_SUBMITTED,
        title: MODERATION_REPORT_NOTIFICATION_TITLE,
        body: `A ${report.targetType.toLowerCase().replace("_", " ")} was reported for ${reasonLabel}`,
        actorId: report.reporterId,
        data: {
          screen: MODERATION_NOTIFICATION_SCREEN,
          reportId: report.id,
          targetType: report.targetType,
          targetId: report.targetId,
        },
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Admin notification failed for moderation report ${report.id}: ${reason}`);
    }
  }

  private async loadProfilesForReports(
    namespace: string,
    reports: ModerationReport[],
  ): Promise<Map<string, UserDirectoryProfile>> {
    try {
      this.logger.debug(`Loading directory profiles for ${reports.length} moderation report(s)`);
      const reporterIds = reports.map((report) => report.reporterId);
      const authorIds = reports.map((report) => report.targetAuthorId ?? "");
      return await this.loadProfilesMap(namespace, mergeUniqueUserIds(reporterIds, authorIds));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.loadProfilesForReports namespace=${namespace}`,
        "Could not load report participant details",
      );
    }
  }

  private async loadProfilesMap(
    namespace: string,
    userIds: string[],
  ): Promise<Map<string, UserDirectoryProfile>> {
    try {
      this.logger.debug(`Loading directory profile map for ${userIds.length} user(s) in namespace ${namespace}`);
      const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
      if (!uniqueIds.length) {
        return new Map<string, UserDirectoryProfile>();
      }
      const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, uniqueIds);
      return new Map(profiles.map((profile) => [profile.userId, profile]));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationService.loadProfilesMap namespace=${namespace}`,
        "Could not load member details",
      );
    }
  }
}
