import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { ProjectCategory } from "../../entity/enums/project-category.enum";
import { ProjectStatus } from "../../entity/enums/project-status.enum";

export class ProjectQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ProjectStatus, description: "Filter by status (OPEN, ACTIVE, COMPLETED, ARCHIVED)" })
  @IsOptional()
  @IsEnum(ProjectStatus, { message: "status must be OPEN, ACTIVE, COMPLETED, or ARCHIVED" })
  status?: ProjectStatus;

  @ApiPropertyOptional({ enum: ProjectCategory, description: "Filter by category" })
  @IsOptional()
  @IsEnum(ProjectCategory, {
    message: "category must be Academic, Hackathon, Startup, Research, Social impact, or Open source",
  })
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
