import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import {
  MODERATION_BLOCK_REASON_MAX_LENGTH,
  MODERATION_TARGET_ID_MAX_LENGTH,
} from "../../constants/moderation.constants";

export class BlockUserReqDto {
  @ApiProperty({
    description: "User ID to block",
    example: "11111111-2222-4333-8444-555555555555",
  })
  @IsString({ message: "blockedUserId must be text" })
  @IsNotEmpty({ message: "blockedUserId is required" })
  @MaxLength(MODERATION_TARGET_ID_MAX_LENGTH, {
    message: `blockedUserId must be at most ${MODERATION_TARGET_ID_MAX_LENGTH} characters`,
  })
  blockedUserId: string;

  @ApiPropertyOptional({
    description: "Optional reason for blocking the user",
    maxLength: MODERATION_BLOCK_REASON_MAX_LENGTH,
  })
  @IsOptional()
  @IsString({ message: "reason must be text" })
  @MaxLength(MODERATION_BLOCK_REASON_MAX_LENGTH, {
    message: `reason must be at most ${MODERATION_BLOCK_REASON_MAX_LENGTH} characters`,
  })
  reason?: string;
}
