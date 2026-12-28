import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { MODERATION_RESOLUTION_NOTES_MAX_LENGTH } from "../../constants/moderation.constants";
import { ModerationAction } from "../../entity/enums/moderation-action.enum";
import { ModerationReportStatus } from "../../entity/enums/moderation-report-status.enum";

export class ResolveModerationReportReqDto {
  @ApiProperty({
    description: "Updated moderation status",
    enum: ModerationReportStatus,
    example: ModerationReportStatus.ACTION_TAKEN,
  })
  @IsEnum(ModerationReportStatus, {
    message: `status must be one of: ${Object.values(ModerationReportStatus).join(", ")}`,
  })
  status: ModerationReportStatus;

  @ApiPropertyOptional({
    description: "Enforcement action taken by the administrator",
    enum: ModerationAction,
    example: ModerationAction.CONTENT_REMOVED,
  })
  @IsOptional()
  @IsEnum(ModerationAction, {
    message: `actionTaken must be one of: ${Object.values(ModerationAction).join(", ")}`,
  })
  actionTaken?: ModerationAction;

  @ApiPropertyOptional({
    description: "Resolution notes recorded by the administrator",
    maxLength: MODERATION_RESOLUTION_NOTES_MAX_LENGTH,
  })
  @IsOptional()
  @IsString({ message: "resolutionNotes must be text" })
  @MaxLength(MODERATION_RESOLUTION_NOTES_MAX_LENGTH, {
    message: `resolutionNotes must be at most ${MODERATION_RESOLUTION_NOTES_MAX_LENGTH} characters`,
  })
  resolutionNotes?: string;
}
