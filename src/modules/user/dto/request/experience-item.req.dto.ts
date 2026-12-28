import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsDateString, IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { PROFILE_TEXT_MAX_LENGTH } from "../../constants/user.constants";
import { ProfileVisibility } from "../../entity/enums/profile-visibility.enum";

export class ExperienceItemReqDto {
  @ApiProperty({ example: "Campus Lab" })
  @IsString({ message: "employer must be text" })
  @MaxLength(PROFILE_TEXT_MAX_LENGTH, { message: `employer must be at most ${PROFILE_TEXT_MAX_LENGTH} characters` })
  employer: string;

  @ApiProperty({ example: "Intern" })
  @IsString({ message: "title must be text" })
  @MaxLength(PROFILE_TEXT_MAX_LENGTH, { message: `title must be at most ${PROFILE_TEXT_MAX_LENGTH} characters` })
  title: string;

  @ApiPropertyOptional({ example: "2025-06-01" })
  @IsOptional()
  @IsDateString({}, { message: "startDate must be a date like 2025-06-01" })
  startDate?: string;

  @ApiPropertyOptional({ example: "2025-08-01" })
  @IsOptional()
  @IsDateString({}, { message: "endDate must be a date like 2025-08-01" })
  endDate?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean({ message: "current must be true or false" })
  current?: boolean;

  @ApiPropertyOptional({ enum: ProfileVisibility })
  @IsOptional()
  @IsEnum(ProfileVisibility, { message: "visibility must be private, campus, or public" })
  visibility?: ProfileVisibility;
}
