import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from "class-validator";

export const ACCOUNT_DELETION_REASONS = [
  "service_unavailable",
  "dont_like_app",
  "bad_experience",
  "others",
] as const;

export type AccountDeletionReason = (typeof ACCOUNT_DELETION_REASONS)[number];

export class DeleteAccountReqDto {
  @ApiProperty({
    description: "Why the user wants to delete the account",
    enum: ACCOUNT_DELETION_REASONS,
    example: "others",
  })
  @IsString()
  @IsNotEmpty()
  @IsIn([...ACCOUNT_DELETION_REASONS])
  reason: AccountDeletionReason;

  @ApiPropertyOptional({
    description: "Required when reason is others",
    example: "Moving to another campus app",
  })
  @ValidateIf((body: DeleteAccountReqDto) => body.reason === "others")
  @IsString()
  @IsNotEmpty({ message: "Please write your reason" })
  @MaxLength(500)
  @IsOptional()
  reasonDetail?: string;

  @ApiProperty({
    description: "User must confirm permanent deletion",
    example: true,
  })
  @IsBoolean()
  confirmed: boolean;
}
