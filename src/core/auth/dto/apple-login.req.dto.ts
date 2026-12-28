import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsOptional, IsString, MinLength } from "class-validator";
import { OAUTH_TOKEN_MIN_LENGTH } from "../constants/auth.constants";

export class AppleLoginReqDto {
  @ApiProperty({ description: "Apple identity token JWT returned by ASAuthorizationAppleIDCredential." })
  @IsString({ message: "identityToken must be text" })
  @MinLength(OAUTH_TOKEN_MIN_LENGTH, { message: "identityToken is invalid" })
  identityToken: string;

  @ApiPropertyOptional({ description: "Optional email provided on first Apple Sign-In." })
  @IsOptional()
  @IsEmail({}, { message: "email must be a valid email address" })
  email?: string;

  @ApiPropertyOptional({ description: "Optional display name provided on first Apple Sign-In." })
  @IsOptional()
  @IsString({ message: "fullName must be text" })
  fullName?: string;

  @ApiPropertyOptional({ example: "nmit", description: "Campus code. Defaults to DEFAULT_TENANT_ID." })
  @IsOptional()
  @IsString({ message: "tenantId must be text" })
  tenantId?: string;
}
