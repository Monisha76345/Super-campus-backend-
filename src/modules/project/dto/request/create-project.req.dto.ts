import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { ProjectCategory } from "../../entity/enums/project-category.enum";
import { ProjectStage } from "../../entity/enums/project-stage.enum";
import { ProjectSupportType } from "../../entity/enums/project-support-type.enum";
import { ProjectVisibility } from "../../entity/enums/project-visibility.enum";

export class ProjectSupportReqDto {
  @ApiProperty({ enum: ProjectSupportType })
  @IsEnum(ProjectSupportType, { message: "serviceType must be a valid support type" })
  serviceType: ProjectSupportType;

  @ApiPropertyOptional({ example: "Frontend Dev, UI Designer" })
  @IsOptional()
  @IsString({ message: "rolesNeeded must be text" })
  @MaxLength(255, { message: "rolesNeeded cannot exceed 255 characters" })
  rolesNeeded?: string;

  @ApiPropertyOptional({ example: "2 - 4" })
  @IsOptional()
  @IsString({ message: "numberOfStudents must be text" })
  @MaxLength(50, { message: "numberOfStudents cannot exceed 50 characters" })
  numberOfStudents?: string;

  @ApiPropertyOptional({ example: "Part-time" })
  @IsOptional()
  @IsString({ message: "commitment must be text" })
  @MaxLength(50, { message: "commitment cannot exceed 50 characters" })
  commitment?: string;

  @ApiPropertyOptional({ example: "React Native, TypeScript" })
  @IsOptional()
  @IsString({ message: "preferredSkills must be text" })
  @MaxLength(255, { message: "preferredSkills cannot exceed 255 characters" })
  preferredSkills?: string;

  @ApiPropertyOptional({ example: "AI/ML Expert" })
  @IsOptional()
  @IsString({ message: "mentorDomain must be text" })
  @MaxLength(255, { message: "mentorDomain cannot exceed 255 characters" })
  mentorDomain?: string;

  @ApiPropertyOptional({ example: "Grant for cloud hosting" })
  @IsOptional()
  @IsString({ message: "fundingDetails must be text" })
  @MaxLength(255, { message: "fundingDetails cannot exceed 255 characters" })
  fundingDetails?: string;
}

export class CreateProjectReqDto {
  @ApiProperty({ example: "Campus Navigator", maxLength: 140 })
  @IsNotEmpty({ message: "title is required" })
  @IsString({ message: "title must be text" })
  @MaxLength(140, { message: "title cannot exceed 140 characters" })
  title: string;

  @ApiProperty({ example: "A mobile map application for freshers", maxLength: 200 })
  @IsNotEmpty({ message: "shortDescription is required" })
  @IsString({ message: "shortDescription must be text" })
  @MaxLength(200, { message: "shortDescription cannot exceed 200 characters" })
  shortDescription: string;

  @ApiPropertyOptional({ example: "Detailed problem statement and system goals..." })
  @IsOptional()
  @IsString({ message: "moreDetails must be text" })
  moreDetails?: string;

  @ApiProperty({ enum: ProjectCategory, example: ProjectCategory.ACADEMIC })
  @IsEnum(ProjectCategory, { message: "category must be a valid project category" })
  category: ProjectCategory;

  @ApiProperty({ enum: ProjectStage, example: ProjectStage.IDEA })
  @IsEnum(ProjectStage, { message: "stage must be a valid project stage" })
  stage: ProjectStage;

  @ApiPropertyOptional({ example: "3 - 6 Months" })
  @IsOptional()
  @IsString({ message: "duration must be text" })
  duration?: string;

  @ApiPropertyOptional({ example: "NMIT North Campus" })
  @IsOptional()
  @IsString({ message: "location must be text" })
  location?: string;

  @ApiProperty({
    enum: ProjectVisibility,
    default: ProjectVisibility.CAMPUS_ONLY,
    example: ProjectVisibility.CAMPUS_ONLY,
  })
  @IsEnum(ProjectVisibility, { message: "visibility must be a valid visibility setting" })
  @IsOptional()
  visibility?: ProjectVisibility;

  @ApiPropertyOptional({ type: [String], example: ["React Native", "TypeScript", "Node.js"] })
  @IsArray({ message: "skills must be a list" })
  @IsString({ each: true, message: "each skill must be text" })
  @IsOptional()
  skills?: string[];

  @ApiPropertyOptional({ type: [ProjectSupportReqDto] })
  @IsArray({ message: "supportNeeds must be a list" })
  @ValidateNested({ each: true, message: "each support need entry is invalid" })
  @Type(() => ProjectSupportReqDto)
  @IsOptional()
  supportNeeds?: ProjectSupportReqDto[];

  @ApiPropertyOptional({ example: "https://example.com/banner.png" })
  @IsOptional()
  @IsString({ message: "bannerUrl must be text" })
  bannerUrl?: string;

  @ApiPropertyOptional({ example: 50000 })
  @IsOptional()
  fundingTarget?: number;

  @ApiPropertyOptional()
  @IsOptional()
  pdfDocument?: any;
}