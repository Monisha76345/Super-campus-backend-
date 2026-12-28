import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { PROFILE_TEXT_MAX_LENGTH } from "../../constants/user.constants";
import { ProfileVisibility } from "../../entity/enums/profile-visibility.enum";

export class EducationItemReqDto {
  @ApiProperty({ example: "NMIT" })
  @IsString({ message: "school must be text" })
  @MaxLength(PROFILE_TEXT_MAX_LENGTH, { message: `school must be at most ${PROFILE_TEXT_MAX_LENGTH} characters` })
  school: string;

  @ApiProperty({ example: "B.E. Artificial Intelligence" })
  @IsString({ message: "degree must be text" })
  @MaxLength(PROFILE_TEXT_MAX_LENGTH, { message: `degree must be at most ${PROFILE_TEXT_MAX_LENGTH} characters` })
  degree: string;

  @ApiPropertyOptional({ example: "2022-08-01" })
  @IsOptional()
  @IsDateString({}, { message: "startDate must be a date like 2022-08-01" })
  startDate?: string;

  @ApiPropertyOptional({ example: "2026-06-01" })
  @IsOptional()
  @IsDateString({}, { message: "endDate must be a date like 2026-06-01" })
  endDate?: string;

  @ApiPropertyOptional({ enum: ProfileVisibility })
  @IsOptional()
  @IsEnum(ProfileVisibility, { message: "visibility must be private, campus, or public" })
  visibility?: ProfileVisibility;
}
