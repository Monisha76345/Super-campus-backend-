import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { ApplyToProjectReqDto } from "../dto/request/apply-to-project.req.dto";
import { CreateProjectReqDto } from "../dto/request/create-project.req.dto";
import { FundProjectReqDto } from "../dto/request/fund-project.req.dto";
import { ProjectQueryDto } from "../dto/request/project-query.dto";
import { UpdateProjectReqDto } from "../dto/request/update-project.req.dto";
import { UpdateProjectStatusReqDto } from "../dto/request/update-project-status.req.dto";
import { ProjectApplicationResDto, ProjectFundResDto, ProjectResDto } from "../dto/response/project.res.dto";
import { ProjectService } from "../service/project.service";
import { ProjectContributionResDto } from "../dto/response/project.res.dto";

@ApiTags("Projects")
@ApiBearerAuth()
@Controller("projects")
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  @ApiOperation({
    summary: "Publish a new campus project",
    description: "Accepts 3-step project data including required skills, funding targets, and support services.",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Project created" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The request body failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project could not be created" })
  async createProject(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateProjectReqDto,
  ): Promise<ApiResponseDto<ProjectResDto>> {
    const result = await this.projectService.createProject(user, dto);
    return ApiResponseDto.success(result, "Project created successfully");
  }

  @Get()
  @ApiOperation({
    summary: "List projects",
    description: "Filter by status, category, domain, supportOffered, supportRequired, or search query.",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of projects matching the filters; pagination is in metadata.pagination", type: [ProjectResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "A query parameter failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The projects could not be loaded" })
  async listProjects(
    @CurrentUser() user: JwtPayload,
    @Query() query: ProjectQueryDto,
  ): Promise<ApiResponseDto<ProjectResDto[]>> {
    const result = await this.projectService.findAll(user, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Get("my")
  @ApiOperation({
    summary: "List current user's projects",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of projects created by the current user; pagination is in metadata.pagination", type: [ProjectResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Your projects could not be loaded" })
  async myProjects(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<ProjectResDto[]>> {
    const result = await this.projectService.findMyProjects(user, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Get(":id")
  @ApiOperation({
    summary: "Get project details by ID",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Project details" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project could not be loaded" })
  async getProject(
    @Param("id") id: string,
    @CurrentUser() user?: JwtPayload,
  ): Promise<ApiResponseDto<ProjectResDto>> {
    const result = await this.projectService.findById(id, user?.sub);
    return ApiResponseDto.success(result, "Success");
  }

  @Patch(":id")
  @ApiOperation({
    summary: "Edit a project",
    description:
      "Updates only the fields sent. skills, supportNeeds, and pdfDocument replace the current set; pdfDocument null removes the document.",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Project updated", type: ProjectResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The request body failed validation" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "The caller is neither the project creator nor an admin" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project could not be updated" })
  async updateProject(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: UpdateProjectReqDto,
  ): Promise<ApiResponseDto<ProjectResDto>> {
    const result = await this.projectService.updateProject(user, id, body);
    return ApiResponseDto.success(result, "Project updated successfully");
  }

  @Patch(":id/status")
  @ApiOperation({
    summary: "Update project status",
    description: "Transitions project status between OPEN, ACTIVE, COMPLETED, and ARCHIVED.",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Project status updated" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The status is missing or not a valid project status" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "The caller is neither the project creator nor an admin" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project status could not be updated" })
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: UpdateProjectStatusReqDto,
  ): Promise<ApiResponseDto<ProjectResDto>> {
    const result = await this.projectService.updateStatus(user, id, body.status);
    return ApiResponseDto.success(result, "Project status updated successfully");
  }

  @Post(":id/fund")
  @ApiOperation({
    summary: "Fund a project via College Funding or Crowdfunding",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Contribution recorded" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The request body failed validation or the amount is not greater than zero" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project could not be funded" })
  async fundProject(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: FundProjectReqDto,
  ): Promise<ApiResponseDto<ProjectFundResDto>> {
    const result = await this.projectService.fundProject(user, id, body);
    return ApiResponseDto.success(result, "Contribution verified and recorded successfully");
  }

  @Post(":id/apply")
  @ApiOperation({
    summary: "Apply for a team role or mentorship in a project",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Application submitted" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The request body failed validation or the role applied for is missing" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The application could not be submitted" })
  async applyToProject(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: ApplyToProjectReqDto,
  ): Promise<ApiResponseDto<ProjectApplicationResDto>> {
    const result = await this.projectService.applyToProject(user, id, body);
    return ApiResponseDto.success(result, "Application submitted successfully");
  }

  @Get(":id/applications")
  @ApiOperation({
    summary: "Get applicants for a project",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of applications for the project; pagination is in metadata.pagination", type: [ProjectApplicationResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project applications could not be loaded" })
  async getApplications(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<ProjectApplicationResDto[]>> {
    const result = await this.projectService.getApplications(user, id, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Get(":id/contributions")
  @ApiOperation({
    summary: "Get funding contributions / backers for a project",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of contributions for the project; pagination is in metadata.pagination", type: [ProjectContributionResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project contributions could not be loaded" })
  async getContributions(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<ProjectContributionResDto[]>> {
    const result = await this.projectService.getContributions(user, id, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Delete(":id")
  @ApiOperation({
    summary: "Delete project (soft delete)",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Project deleted" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "The caller is neither the project creator nor an admin" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project could not be deleted" })
  async deleteProject(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<null>> {
    await this.projectService.deleteProject(user, id);
    return ApiResponseDto.success(null, "Project deleted successfully");
  }
}
