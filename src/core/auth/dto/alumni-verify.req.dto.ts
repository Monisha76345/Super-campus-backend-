import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Length, MinLength } from "class-validator";
import { MOBILE_MIN_LENGTH, OTP_CODE_LENGTH, PASSWORD_MIN_LENGTH } from "../constants/auth.constants";

export class AlumniVerifyReqDto {
  @ApiProperty({ example: "1NT22AD015" })
  @IsString({ message: "usn must be text" })
  @MinLength(1, { message: "usn is required" })
  usn: string;

  @ApiProperty({ example: "9876543210" })
  @IsString({ message: "mobile must be text" })
  @MinLength(MOBILE_MIN_LENGTH, { message: `mobile must be at least ${MOBILE_MIN_LENGTH} digits` })
  mobile: string;

  @ApiProperty({ example: "123456" })
  @IsString({ message: "otp must be text" })
  @Length(OTP_CODE_LENGTH, OTP_CODE_LENGTH, { message: `otp must be exactly ${OTP_CODE_LENGTH} digits` })
  otp: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString({ message: "password must be text" })
  @MinLength(PASSWORD_MIN_LENGTH, { message: `password must be at least ${PASSWORD_MIN_LENGTH} characters` })
  password: string;

  @ApiPropertyOptional({ example: "nmit" })
  @IsOptional()
  @IsString({ message: "tenantId must be text" })
  tenantId?: string;
}
