import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { ProfileVisibility } from "../../entity/enums/profile-visibility.enum";

export class EducationItemReqDto {
  @ApiProperty({ example: "NMIT" })
  @IsString({ message: "school must be text" })
  @MaxLength(120, { message: "school must be at most 120 characters" })
  school: string;

  @ApiProperty({ example: "B.E. Artificial Intelligence" })
  @IsString({ message: "degree must be text" })
  @MaxLength(120, { message: "degree must be at most 120 characters" })
  degree: string;

  @ApiPropertyOptional({ example: "2022-08-01" })
  @IsOptional()
  @IsDateString({}, { message: "startDate must be a valid date" })
  startDate?: string;

  @ApiPropertyOptional({ example: "2026-06-01" })
  @IsOptional()
  @IsDateString({}, { message: "endDate must be a valid date" })
  endDate?: string;

  @ApiPropertyOptional({ enum: ProfileVisibility })
  @IsOptional()
  @IsEnum(ProfileVisibility, { message: "visibility must be a valid profile visibility option" })
  visibility?: ProfileVisibility;
}