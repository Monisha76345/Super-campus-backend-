import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import {
  MODERATION_DETAILS_MAX_LENGTH,
  MODERATION_TARGET_ID_MAX_LENGTH,
} from "../../constants/moderation.constants";
import { ModerationReason } from "../../entity/enums/moderation-reason.enum";
import { ModerationTargetType } from "../../entity/enums/moderation-target-type.enum";

export class CreateModerationReportReqDto {
  @ApiProperty({
    description: "Kind of content or account being reported",
    enum: ModerationTargetType,
    example: ModerationTargetType.POST,
  })
  @IsEnum(ModerationTargetType, {
    message: `targetType must be one of: ${Object.values(ModerationTargetType).join(", ")}`,
  })
  targetType: ModerationTargetType;

  @ApiProperty({
    description: "ID of the reported content item or user",
    example: "11111111-2222-4333-8444-555555555555",
  })
  @IsString({ message: "targetId must be text" })
  @IsNotEmpty({ message: "targetId is required" })
  @MaxLength(MODERATION_TARGET_ID_MAX_LENGTH, {
    message: `targetId must be at most ${MODERATION_TARGET_ID_MAX_LENGTH} characters`,
  })
  targetId: string;

  @ApiPropertyOptional({
    description: "Optional parent ID (e.g. postId when reporting a comment, or threadId when reporting a chat message)",
  })
  @IsOptional()
  @IsString({ message: "parentTargetId must be text" })
  @MaxLength(MODERATION_TARGET_ID_MAX_LENGTH, {
    message: `parentTargetId must be at most ${MODERATION_TARGET_ID_MAX_LENGTH} characters`,
  })
  parentTargetId?: string;

  @ApiProperty({
    description: "Reason for reporting",
    enum: ModerationReason,
    example: ModerationReason.HARASSMENT,
  })
  @IsEnum(ModerationReason, {
    message: `reason must be one of: ${Object.values(ModerationReason).join(", ")}`,
  })
  reason: ModerationReason;

  @ApiPropertyOptional({
    description: "Additional context for moderators",
    maxLength: MODERATION_DETAILS_MAX_LENGTH,
  })
  @IsOptional()
  @IsString({ message: "details must be text" })
  @MaxLength(MODERATION_DETAILS_MAX_LENGTH, {
    message: `details must be at most ${MODERATION_DETAILS_MAX_LENGTH} characters`,
  })
  details?: string;

  @ApiPropertyOptional({
    description: "When true, also blocks the content author for the caller",
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: "blockUser must be true or false" })
  blockUser?: boolean;
}
