import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString } from "class-validator";
import { ProjectCategory } from "../../entity/enums/project-category.enum";
import { ProjectStatus } from "../../entity/enums/project-status.enum";

export class ProjectQueryDto {
  @ApiPropertyOptional({ enum: ProjectStatus, description: "Filter by status (OPEN, ACTIVE, COMPLETED, ARCHIVED)" })
  @IsOptional()
  @IsEnum(ProjectStatus, { message: "status must be a valid project status" })
  status?: ProjectStatus;

  @ApiPropertyOptional({ enum: ProjectCategory, description: "Filter by category" })
  @IsOptional()
  @IsEnum(ProjectCategory, { message: "category must be a valid project category" })
  category?: ProjectCategory;

  @ApiPropertyOptional({ description: "Search query for title, description, or skills" })
  @IsOptional()
  @IsString({ message: "search must be text" })
  search?: string;

  @ApiPropertyOptional({ description: "Show only projects created by logged-in user" })
  @IsOptional()
  @IsString({ message: "mine must be text" })
  mine?: string;

  @ApiPropertyOptional({ description: "Filter by project domain (e.g. AI/ML, Web, Mobile, IoT, Cloud, Blockchain)" })
  @IsOptional()
  @IsString({ message: "domain must be text" })
  domain?: string;

  @ApiPropertyOptional({ description: "Filter by support offered (e.g. HIRE_STUDENTS, HIRE_MENTOR)" })
  @IsOptional()
  @IsString({ message: "supportOffered must be text" })
  supportOffered?: string;

  @ApiPropertyOptional({ description: "Filter by support required (e.g. COLLEGE_FUNDING, CROWDFUNDING)" })
  @IsOptional()
  @IsString({ message: "supportRequired must be text" })
  supportRequired?: string;
}