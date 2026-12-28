import type { UserDirectoryProfile } from "src/modules/user/types/user-directory.types";
import { DEFAULT_BLOCKED_USER_NAME } from "../constants/moderation.constants";
import { BlockUserReqDto } from "../dto/request/block-user.req.dto";
import { CreateModerationReportReqDto } from "../dto/request/create-moderation-report.req.dto";
import { ModerationReportResDto } from "../dto/response/moderation-report.res.dto";
import { UserBlockResDto } from "../dto/response/user-block.res.dto";
import { ModerationAction } from "../entity/enums/moderation-action.enum";
import { ModerationReportStatus } from "../entity/enums/moderation-report-status.enum";
import { ModerationReport } from "../entity/moderation-report.model";
import { UserBlock } from "../entity/user-block.model";
import { truncateSnapshot } from "../helpers/moderation.helper";
import type { ModerationTargetSummary } from "../types/moderation.types";

export class ModerationMapper {
  static toNewReportEntity(
    id: string,
    campusId: string,
    reporterId: string,
    dto: CreateModerationReportReqDto,
    target: ModerationTargetSummary,
  ): ModerationReport {
    const entity = new ModerationReport();
    entity.id = id;
    entity.campusId = campusId;
    entity.reporterId = reporterId;
    entity.targetType = dto.targetType;
    entity.targetId = dto.targetId.trim();
    entity.parentTargetId = target.parentTargetId ?? dto.parentTargetId?.trim() ?? null;
    entity.targetAuthorId = target.targetAuthorId;
    entity.reason = dto.reason;
    entity.details = dto.details?.trim() || null;
    entity.contentSnapshot = truncateSnapshot(target.contentSnapshot);
    entity.status = ModerationReportStatus.PENDING;
    entity.actionTaken = ModerationAction.NONE;
    entity.reviewedBy = null;
    entity.reviewedAt = null;
    entity.resolutionNotes = null;
    entity.createdBy = reporterId;
    entity.updatedBy = reporterId;
    return entity;
  }

  static toReportResponse(
    report: ModerationReport,
    profilesByUserId: Map<string, UserDirectoryProfile>,
  ): ModerationReportResDto {
    const reporterName = profilesByUserId.get(report.reporterId)?.directory?.fullName ?? null;
    const targetAuthorName = report.targetAuthorId
      ? profilesByUserId.get(report.targetAuthorId)?.directory?.fullName ?? null
      : null;

    return {
      id: report.id,
      campusId: report.campusId,
      reporterId: report.reporterId,
      reporterName,
      targetType: report.targetType,
      targetId: report.targetId,
      parentTargetId: report.parentTargetId,
      targetAuthorId: report.targetAuthorId,
      targetAuthorName,
      reason: report.reason,
      details: report.details,
      contentSnapshot: report.contentSnapshot,
      status: report.status,
      actionTaken: report.actionTaken,
      reviewedBy: report.reviewedBy,
      reviewedAt: report.reviewedAt ? new Date(report.reviewedAt).toISOString() : null,
      resolutionNotes: report.resolutionNotes,
      createdAt: report.createdAt ? new Date(report.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: report.updatedAt ? new Date(report.updatedAt).toISOString() : new Date().toISOString(),
    };
  }

  static toNewBlockEntity(
    id: string,
    campusId: string,
    blockerId: string,
    dto: BlockUserReqDto,
  ): UserBlock {
    const entity = new UserBlock();
    entity.id = id;
    entity.campusId = campusId;
    entity.blockerId = blockerId;
    entity.blockedUserId = dto.blockedUserId.trim();
    entity.reason = dto.reason?.trim() || null;
    entity.createdBy = blockerId;
    entity.updatedBy = blockerId;
    return entity;
  }

  static toBlockResponse(block: UserBlock, profile: UserDirectoryProfile | undefined): UserBlockResDto {
    return {
      id: block.id,
      blockedUserId: block.blockedUserId,
      blockedUserName: profile?.directory?.fullName ?? DEFAULT_BLOCKED_USER_NAME,
      blockedUserPhotoKey: profile?.photoKey ?? null,
      reason: block.reason,
      createdAt: block.createdAt ? new Date(block.createdAt).toISOString() : new Date().toISOString(),
    };
  }
}
