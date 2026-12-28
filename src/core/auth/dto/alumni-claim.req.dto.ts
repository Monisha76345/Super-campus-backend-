import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MinLength } from "class-validator";
import { MOBILE_MIN_LENGTH } from "../constants/auth.constants";

export class AlumniClaimReqDto {
  @ApiProperty({ example: "1NT22AD015" })
  @IsString({ message: "usn must be text" })
  @MinLength(1, { message: "usn is required" })
  usn: string;

  @ApiProperty({ example: "9876543210" })
  @IsString({ message: "mobile must be text" })
  @MinLength(MOBILE_MIN_LENGTH, { message: `mobile must be at least ${MOBILE_MIN_LENGTH} digits` })
  mobile: string;

  @ApiPropertyOptional({ example: "nmit" })
  @IsOptional()
  @IsString({ message: "tenantId must be text" })
  tenantId?: string;
}
