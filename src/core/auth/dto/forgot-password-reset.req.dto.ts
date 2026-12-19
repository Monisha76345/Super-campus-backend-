import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";
import { PASSWORD_MIN_LENGTH } from "../constants/auth.constants";

export class ForgotPasswordResetReqDto {
  @ApiProperty({ description: "One-time reset token returned from OTP verification" })
  @IsString({ message: "resetToken must be text" })
  resetToken: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH, example: "Secret@123", description: "New password (minimum 8 characters)" })
  @IsString({ message: "password must be text" })
  @MinLength(PASSWORD_MIN_LENGTH, { message: `password must be at least ${PASSWORD_MIN_LENGTH} characters` })
  password: string;
}
