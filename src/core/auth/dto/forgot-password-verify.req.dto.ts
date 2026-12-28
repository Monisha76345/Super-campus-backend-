import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, Length } from "class-validator";
import { OTP_CODE_LENGTH } from "../constants/auth.constants";

export class ForgotPasswordVerifyReqDto {
  @ApiProperty({ example: "1nt21cs001@nmit.ac.in", description: "Registered college email" })
  @IsEmail({}, { message: "email must be a valid email address" })
  email: string;

  @ApiProperty({ example: "123456", description: "6-digit OTP code" })
  @IsString({ message: "otp must be text" })
  @Length(OTP_CODE_LENGTH, OTP_CODE_LENGTH, { message: `otp must be exactly ${OTP_CODE_LENGTH} digits` })
  otp: string;
}
