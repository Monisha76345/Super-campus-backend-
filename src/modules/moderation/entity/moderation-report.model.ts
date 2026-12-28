import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import { BaseCamelCase } from "src/core/models/base.model";
import { ModerationAction } from "./enums/moderation-action.enum";
import { ModerationReason } from "./enums/moderation-reason.enum";
import { ModerationReportStatus } from "./enums/moderation-report-status.enum";
import { ModerationTargetType } from "./enums/moderation-target-type.enum";

@Entity({ name: "moderation_reports" })
@Index("ix_moderation_reports_campus_status_created", ["campusId", "status", "createdAt"])
@Index("ix_moderation_reports_target", ["targetType", "targetId"])
@Index("ix_moderation_reports_reporter_target", ["reporterId", "targetType", "targetId"])
@Index("ix_moderation_reports_targetAuthorId", ["targetAuthorId"])
export class ModerationReport extends BaseCamelCase {
  @PrimaryColumn({ type: "varchar", length: 36 })
  id: string;

  @Column({ type: "varchar", length: 64 })
  campusId: string;

  @Column({ type: "varchar", length: 36 })
  reporterId: string;

  @Column({ type: "enum", enum: ModerationTargetType })
  targetType: ModerationTargetType;

  @Column({ type: "varchar", length: 36 })
  targetId: string;

  @Column({ type: "varchar", length: 36, nullable: true })
  parentTargetId: string | null;

  @Column({ type: "varchar", length: 36, nullable: true })
  targetAuthorId: string | null;

  @Column({ type: "enum", enum: ModerationReason })
  reason: ModerationReason;

  @Column({ type: "varchar", length: 1000, nullable: true })
  details: string | null;

  @Column({ type: "text", nullable: true })
  contentSnapshot: string | null;

  @Column({
    type: "enum",
    enum: ModerationReportStatus,
    default: ModerationReportStatus.PENDING,
  })
  status: ModerationReportStatus;

  @Column({
    type: "enum",
    enum: ModerationAction,
    default: ModerationAction.NONE,
  })
  actionTaken: ModerationAction;

  @Column({ type: "varchar", length: 36, nullable: true })
  reviewedBy: string | null;

  @Column({ type: "datetime", precision: 6, nullable: true })
  reviewedAt: Date | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  resolutionNotes: string | null;
}
