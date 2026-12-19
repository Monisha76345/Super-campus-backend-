import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class ApplyToProjectReqDto {
  @ApiProperty({ example: "Frontend Dev" })
  @IsString({ message: "roleApplied must be text" })
  @IsNotEmpty({ message: "roleApplied is required" })
  @MaxLength(100, { message: "roleApplied must be at most 100 characters" })
  roleApplied: string;

  @ApiPropertyOptional({ description: "ID of the project support need being applied for" })
  @IsOptional()
  @IsString({ message: "supportId must be text" })
  @MaxLength(36, { message: "supportId must be at most 36 characters" })
  supportId?: string;

  @ApiPropertyOptional({ example: "I have built two React Native apps" })
  @IsOptional()
  @IsString({ message: "message must be text" })
  message?: string;
}
