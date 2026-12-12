import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Length, MinLength } from "class-validator";

export class AlumniVerifyReqDto {
  @ApiProperty({ example: "1NT22AD015" })
  @IsString({ message: "usn must be text" })
  @MinLength(1, { message: "usn is required" })
  usn: string;

  @ApiProperty({ example: "9876543210" })
  @IsString({ message: "mobile must be text" })
  @MinLength(10, { message: "mobile must be at least 10 digits" })
  mobile: string;

  @ApiProperty({ example: "123456" })
  @IsString({ message: "otp must be text" })
  @Length(6, 6, { message: "otp must be exactly 6 digits" })
  otp: string;

  @ApiProperty({ minLength: 8 })
  @IsString({ message: "password must be text" })
  @MinLength(8, { message: "password must be at least 8 characters" })
  password: string;

  @ApiPropertyOptional({ example: "nmit" })
  @IsOptional()
  @IsString({ message: "tenantId must be text" })
  tenantId?: string;
}
