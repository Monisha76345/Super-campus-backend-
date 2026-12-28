import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MinLength } from "class-validator";
import { OAUTH_TOKEN_MIN_LENGTH } from "../constants/auth.constants";

export class GoogleLoginReqDto {
  @ApiProperty({ description: "Google OIDC ID token issued for an @nmit.ac.in or @nitte.edu.in account." })
  @IsString({ message: "idToken must be text" })
  @MinLength(OAUTH_TOKEN_MIN_LENGTH, { message: "idToken is invalid" })
  idToken: string;

  @ApiPropertyOptional({ example: "nmit", description: "Campus code. Defaults to DEFAULT_TENANT_ID." })
  @IsOptional()
  @IsString({ message: "tenantId must be text" })
  tenantId?: string;
}
