import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MinLength } from "class-validator";
import { LOGIN_ID_MIN_LENGTH } from "../constants/auth.constants";

export class LoginReqDto {
  @ApiProperty({
    example: "1nt22ad015.druva@nmit.ac.in",
    description: "College email for student, faculty, and admin. Alumni use their USN.",
  })
  @IsString({ message: "email must be text" })
  @MinLength(LOGIN_ID_MIN_LENGTH, { message: `email must be at least ${LOGIN_ID_MIN_LENGTH} characters` })
  email: string;

  @ApiProperty({ example: "campus2026" })
  @IsString({ message: "password must be text" })
  @MinLength(1, { message: "password is required" })
  password: string;

  @ApiPropertyOptional({ example: "nmit", description: "Campus code. Defaults to DEFAULT_TENANT_ID." })
  @IsOptional()
  @IsString({ message: "tenantId must be text" })
  tenantId?: string;
}
