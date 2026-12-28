import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from "class-validator";
import {
  ACCOUNT_DELETION_OTHER_REASON,
  ACCOUNT_DELETION_REASONS,
  DELETION_REASON_DETAIL_MAX_LENGTH,
} from "../../constants/user.constants";
import type { AccountDeletionReason } from "../../types/user.types";

export class DeleteAccountReqDto {
  @ApiProperty({
    description: "Why the user wants to delete the account",
    enum: ACCOUNT_DELETION_REASONS,
    example: "others",
  })
  @IsString({ message: "reason must be text" })
  @IsNotEmpty({ message: "reason is required" })
  @IsIn([...ACCOUNT_DELETION_REASONS], {
    message: `reason must be one of: ${ACCOUNT_DELETION_REASONS.join(", ")}`,
  })
  reason: AccountDeletionReason;

  @ApiPropertyOptional({
    description: "Required when reason is others",
    example: "Moving to another campus app",
  })
  @ValidateIf((body: DeleteAccountReqDto) => body.reason === ACCOUNT_DELETION_OTHER_REASON)
  @IsString({ message: "reasonDetail must be text" })
  @IsNotEmpty({ message: "Please write your reason" })
  @MaxLength(DELETION_REASON_DETAIL_MAX_LENGTH, {
    message: `reasonDetail must be at most ${DELETION_REASON_DETAIL_MAX_LENGTH} characters`,
  })
  @IsOptional()
  reasonDetail?: string;

  @ApiProperty({
    description: "User must confirm permanent deletion",
    example: true,
  })
  @IsBoolean({ message: "confirmed must be true or false" })
  confirmed: boolean;
}
