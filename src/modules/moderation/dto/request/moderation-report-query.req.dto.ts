import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { ModerationReportStatus } from "../../entity/enums/moderation-report-status.enum";
import { ModerationTargetType } from "../../entity/enums/moderation-target-type.enum";

export class ModerationReportQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: "Filter reports by review status",
    enum: ModerationReportStatus,
  })
  @IsOptional()
  @IsEnum(ModerationReportStatus, {
    message: `status must be one of: ${Object.values(ModerationReportStatus).join(", ")}`,
  })
  status?: ModerationReportStatus;

  @ApiPropertyOptional({
    description: "Filter reports by target content type",
    enum: ModerationTargetType,
  })
  @IsOptional()
  @IsEnum(ModerationTargetType, {
    message: `targetType must be one of: ${Object.values(ModerationTargetType).join(", ")}`,
  })
  targetType?: ModerationTargetType;
}
