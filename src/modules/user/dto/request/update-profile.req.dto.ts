import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import { ProfileVisibility } from "../../entity/enums/profile-visibility.enum";
import { ResidencyStatus } from "../../entity/enums/residency-status.enum";

export class UpdateProfileReqDto {
  @ApiPropertyOptional({ example: "Druva" })
  @IsOptional()
  @IsString({ message: "firstName must be text" })
  @MaxLength(80, { message: "firstName must be at most 80 characters" })
  firstName?: string;

  @ApiPropertyOptional({ example: "N" })
  @IsOptional()
  @IsString({ message: "lastName must be text" })
  @MaxLength(80, { message: "lastName must be at most 80 characters" })
  lastName?: string;

  @ApiPropertyOptional({ example: "druva_nmit" })
  @IsOptional()
  @IsString({ message: "handle must be text" })
  @MinLength(3, { message: "handle must be at least 3 characters" })
  @MaxLength(40, { message: "handle must be at most 40 characters" })
  handle?: string;

  @ApiPropertyOptional({ example: 2027 })
  @IsOptional()
  @IsInt({ message: "graduationYear must be a whole number" })
  @Min(1990, { message: "graduationYear must be 1990 or later" })
  @Max(2100, { message: "graduationYear must be 2100 or earlier" })
  graduationYear?: number;

  @ApiPropertyOptional({ enum: ProfileVisibility })
  @IsOptional()
  @IsEnum(ProfileVisibility, { message: "visibility must be a valid profile visibility option" })
  visibility?: ProfileVisibility;

  @ApiPropertyOptional({ enum: ResidencyStatus })
  @IsOptional()
  @IsEnum(ResidencyStatus, { message: "residency must be a valid residency option" })
  residency?: ResidencyStatus;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString({ message: "bio must be text" })
  @MaxLength(500, { message: "bio must be at most 500 characters" })
  bio?: string;

  @ApiPropertyOptional({ example: "Computer Science & Engineering" })
  @IsOptional()
  @IsString({ message: "department must be text" })
  @MaxLength(120, { message: "department must be at most 120 characters" })
  department?: string;

  @ApiPropertyOptional({ example: "2025" })
  @IsOptional()
  @IsString({ message: "batch must be text" })
  @MaxLength(32, { message: "batch must be at most 32 characters" })
  batch?: string;

  @ApiPropertyOptional({ example: "1MS21CS045" })
  @IsOptional()
  @IsString({ message: "usn must be text" })
  @MaxLength(64, { message: "usn must be at most 64 characters" })
  usn?: string;

  @ApiPropertyOptional({ example: "student@campus.edu" })
  @IsOptional()
  @IsString({ message: "collegeEmail must be text" })
  @MaxLength(120, { message: "collegeEmail must be at most 120 characters" })
  collegeEmail?: string;
}