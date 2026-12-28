import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ModerationAction } from "../../entity/enums/moderation-action.enum";
import { ModerationReason } from "../../entity/enums/moderation-reason.enum";
import { ModerationReportStatus } from "../../entity/enums/moderation-report-status.enum";
import { ModerationTargetType } from "../../entity/enums/moderation-target-type.enum";

export class ModerationReportResDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  campusId: string;

  @ApiProperty()
  reporterId: string;

  @ApiPropertyOptional({ nullable: true })
  reporterName: string | null;

  @ApiProperty({ enum: ModerationTargetType })
  targetType: ModerationTargetType;

  @ApiProperty()
  targetId: string;

  @ApiPropertyOptional({ nullable: true })
  parentTargetId: string | null;

  @ApiPropertyOptional({ nullable: true })
  targetAuthorId: string | null;

  @ApiPropertyOptional({ nullable: true })
  targetAuthorName: string | null;

  @ApiProperty({ enum: ModerationReason })
  reason: ModerationReason;

  @ApiPropertyOptional({ nullable: true })
  details: string | null;

  @ApiPropertyOptional({ nullable: true })
  contentSnapshot: string | null;

  @ApiProperty({ enum: ModerationReportStatus })
  status: ModerationReportStatus;

  @ApiProperty({ enum: ModerationAction })
  actionTaken: ModerationAction;

  @ApiPropertyOptional({ nullable: true })
  reviewedBy: string | null;

  @ApiPropertyOptional({ nullable: true })
  reviewedAt: string | null;

  @ApiPropertyOptional({ nullable: true })
  resolutionNotes: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
