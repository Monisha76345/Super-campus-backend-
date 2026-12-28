import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import {
  GRADUATION_YEAR_MAX,
  GRADUATION_YEAR_MIN,
  PROFILE_BATCH_MAX_LENGTH,
  PROFILE_BIO_MAX_LENGTH,
  PROFILE_HANDLE_MAX_LENGTH,
  PROFILE_HANDLE_MIN_LENGTH,
  PROFILE_NAME_MAX_LENGTH,
  PROFILE_TEXT_MAX_LENGTH,
  PROFILE_USN_MAX_LENGTH,
} from "../../constants/user.constants";
import { ProfileVisibility } from "../../entity/enums/profile-visibility.enum";
import { ResidencyStatus } from "../../entity/enums/residency-status.enum";

export class UpdateProfileReqDto {
  @ApiPropertyOptional({ example: "Druva" })
  @IsOptional()
  @IsString({ message: "firstName must be text" })
  @MaxLength(PROFILE_NAME_MAX_LENGTH, { message: `firstName must be at most ${PROFILE_NAME_MAX_LENGTH} characters` })
  firstName?: string;

  @ApiPropertyOptional({ example: "N" })
  @IsOptional()
  @IsString({ message: "lastName must be text" })
  @MaxLength(PROFILE_NAME_MAX_LENGTH, { message: `lastName must be at most ${PROFILE_NAME_MAX_LENGTH} characters` })
  lastName?: string;

  @ApiPropertyOptional({ example: "druva_nmit" })
  @IsOptional()
  @IsString({ message: "handle must be text" })
  @MinLength(PROFILE_HANDLE_MIN_LENGTH, { message: `handle must be at least ${PROFILE_HANDLE_MIN_LENGTH} characters` })
  @MaxLength(PROFILE_HANDLE_MAX_LENGTH, { message: `handle must be at most ${PROFILE_HANDLE_MAX_LENGTH} characters` })
  handle?: string;

  @ApiPropertyOptional({ example: 2027 })
  @IsOptional()
  @IsInt({ message: "graduationYear must be a whole number" })
  @Min(GRADUATION_YEAR_MIN, { message: `graduationYear must be ${GRADUATION_YEAR_MIN} or later` })
  @Max(GRADUATION_YEAR_MAX, { message: `graduationYear must be ${GRADUATION_YEAR_MAX} or earlier` })
  graduationYear?: number;

  @ApiPropertyOptional({ enum: ProfileVisibility })
  @IsOptional()
  @IsEnum(ProfileVisibility, { message: "visibility must be private, campus, or public" })
  visibility?: ProfileVisibility;

  @ApiPropertyOptional({ enum: ResidencyStatus })
  @IsOptional()
  @IsEnum(ResidencyStatus, { message: "residency must be not_set, day_scholar, or hostel_resident" })
  residency?: ResidencyStatus;

  @ApiPropertyOptional({ maxLength: PROFILE_BIO_MAX_LENGTH })
  @IsOptional()
  @IsString({ message: "bio must be text" })
  @MaxLength(PROFILE_BIO_MAX_LENGTH, { message: `bio must be at most ${PROFILE_BIO_MAX_LENGTH} characters` })
  bio?: string;

  @ApiPropertyOptional({ example: "Computer Science & Engineering" })
  @IsOptional()
  @IsString({ message: "department must be text" })
  @MaxLength(PROFILE_TEXT_MAX_LENGTH, { message: `department must be at most ${PROFILE_TEXT_MAX_LENGTH} characters` })
  department?: string;

  @ApiPropertyOptional({ example: "2025" })
  @IsOptional()
  @IsString({ message: "batch must be text" })
  @MaxLength(PROFILE_BATCH_MAX_LENGTH, { message: `batch must be at most ${PROFILE_BATCH_MAX_LENGTH} characters` })
  batch?: string;

  @ApiPropertyOptional({ example: "1MS21CS045" })
  @IsOptional()
  @IsString({ message: "usn must be text" })
  @MaxLength(PROFILE_USN_MAX_LENGTH, { message: `usn must be at most ${PROFILE_USN_MAX_LENGTH} characters` })
  usn?: string;

  @ApiPropertyOptional({ example: "student@campus.edu" })
  @IsOptional()
  @IsString({ message: "collegeEmail must be text" })
  @MaxLength(PROFILE_TEXT_MAX_LENGTH, { message: `collegeEmail must be at most ${PROFILE_TEXT_MAX_LENGTH} characters` })
  collegeEmail?: string;
}
