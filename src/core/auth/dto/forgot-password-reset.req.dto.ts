import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

export class ForgotPasswordResetReqDto {
  @ApiProperty({ description: "One-time reset token returned from OTP verification" })
  @IsString({ message: "resetToken must be text" })
  resetToken: string;

  @ApiProperty({ minLength: 8, example: "Secret@123", description: "New password (minimum 8 characters)" })
  @IsString({ message: "password must be text" })
  @MinLength(8, { message: "password must be at least 8 characters" })
  password: string;
}
