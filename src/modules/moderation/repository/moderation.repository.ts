import { EntityManager, In } from "typeorm";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { OPEN_REPORT_STATUSES } from "../constants/moderation.constants";
import { ModerationReportStatus } from "../entity/enums/moderation-report-status.enum";
import { ModerationTargetType } from "../entity/enums/moderation-target-type.enum";
import { ModerationReport } from "../entity/moderation-report.model";
import { UserBlock } from "../entity/user-block.model";
import type { ReportListFilters } from "../types/moderation.types";

export class ModerationRepository {
  constructor(private readonly manager: EntityManager) {}

  saveReport(report: ModerationReport): Promise<ModerationReport> {
    return this.manager.getRepository(ModerationReport).save(report);
  }

  findReportById(id: string): Promise<ModerationReport | null> {
    return this.manager.getRepository(ModerationReport).findOne({ where: { id } });
  }

  findOpenReportByReporterAndTarget(
    campusId: string,
    reporterId: string,
    targetType: ModerationTargetType,
    targetId: string,
  ): Promise<ModerationReport | null> {
    return this.manager.getRepository(ModerationReport).findOne({
      where: {
        campusId,
        reporterId,
        targetType,
        targetId,
        status: In([...OPEN_REPORT_STATUSES]),
      },
    });
  }

  findReportsPage(
    campusId: string,
    filters: ReportListFilters,
    window: PageWindow,
  ): Promise<[ModerationReport[], number]> {
    const qb = this.manager
      .getRepository(ModerationReport)
      .createQueryBuilder("report")
      .where("report.campusId = :campusId", { campusId });

    if (filters.status) {
      qb.andWhere("report.status = :status", { status: filters.status });
    }
    if (filters.targetType) {
      qb.andWhere("report.targetType = :targetType", { targetType: filters.targetType });
    }
    if (filters.reporterId) {
      qb.andWhere("report.reporterId = :reporterId", { reporterId: filters.reporterId });
    }

    return qb
      .orderBy("report.createdAt", "DESC")
      .addOrderBy("report.id", "ASC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }

  async findReportedTargetIds(
    campusId: string,
    reporterId: string,
    targetType: ModerationTargetType,
  ): Promise<string[]> {
    const rows = await this.manager
      .getRepository(ModerationReport)
      .createQueryBuilder("report")
      .select("DISTINCT report.targetId", "targetId")
      .where("report.campusId = :campusId", { campusId })
      .andWhere("report.reporterId = :reporterId", { reporterId })
      .andWhere("report.targetType = :targetType", { targetType })
      .andWhere("report.status <> :dismissed", { dismissed: ModerationReportStatus.DISMISSED })
      .andWhere("report.deletedAt IS NULL")
      .getRawMany<{ targetId: string }>();

    return rows.map((row) => row.targetId).filter(Boolean);
  }

  saveBlock(block: UserBlock): Promise<UserBlock> {
    return this.manager.getRepository(UserBlock).save(block);
  }

  findBlockByPairIncludingDeleted(
    campusId: string,
    blockerId: string,
    blockedUserId: string,
  ): Promise<UserBlock | null> {
    return this.manager.getRepository(UserBlock).findOne({
      where: { campusId, blockerId, blockedUserId },
      withDeleted: true,
    });
  }

  findActiveBlockByPair(
    campusId: string,
    blockerId: string,
    blockedUserId: string,
  ): Promise<UserBlock | null> {
    return this.manager.getRepository(UserBlock).findOne({
      where: { campusId, blockerId, blockedUserId },
    });
  }

  findBlockedByUserPage(
    campusId: string,
    blockerId: string,
    window: PageWindow,
  ): Promise<[UserBlock[], number]> {
    return this.manager.getRepository(UserBlock).findAndCount({
      where: { campusId, blockerId },
      order: { createdAt: "DESC", id: "ASC" },
      skip: window.skip,
      take: window.take,
    });
  }

  findBlockRelationsForUser(campusId: string, userId: string): Promise<UserBlock[]> {
    return this.manager.getRepository(UserBlock).find({
      where: [
        { campusId, blockerId: userId },
        { campusId, blockedUserId: userId },
      ],
    });
  }

  async isEitherBlocked(campusId: string, userA: string, userB: string): Promise<boolean> {
    const count = await this.manager.getRepository(UserBlock).count({
      where: [
        { campusId, blockerId: userA, blockedUserId: userB },
        { campusId, blockerId: userB, blockedUserId: userA },
      ],
    });
    return count > 0;
  }

  async softDeleteBlock(id: string, actorId: string): Promise<void> {
    const repo = this.manager.getRepository(UserBlock);
    await repo.update(id, { deletedBy: actorId, updatedBy: actorId });
    await repo.softDelete(id);
  }
}
