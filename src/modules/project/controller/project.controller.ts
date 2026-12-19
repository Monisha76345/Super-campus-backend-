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
import { CreateProjectReqDto } from "../dto/request/create-project.req.dto";
import { ProjectQueryDto } from "../dto/request/project-query.dto";
import { UpdateProjectStatusReqDto } from "../dto/request/update-project-status.req.dto";
import {
  ProjectApplicationResDto,
  ProjectContributionResDto,
  ProjectFundResDto,
  ProjectResDto,
} from "../dto/response/project.res.dto";
import { ProjectService } from "../service/project.service";
import { ApplyToProjectBody, FundProjectBody } from "../types/project.types";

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
  @ApiResponse({ status: HttpStatus.OK, description: "Projects matching the filters" })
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
  @ApiResponse({ status: HttpStatus.OK, description: "Projects created by the current user" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Your projects could not be loaded" })
  async myProjects(
    @CurrentUser() user: JwtPayload,
  ): Promise<ApiResponseDto<ProjectResDto[]>> {
    const result = await this.projectService.findMyProjects(user);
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
  ): Promise<ApiResponseDto<ProjectResDto>> {
    const result = await this.projectService.findById(id);
    return ApiResponseDto.success(result, "Success");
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
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The contribution amount is missing or not greater than zero" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project could not be funded" })
  async fundProject(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: FundProjectBody,
  ): Promise<ApiResponseDto<ProjectFundResDto>> {
    const result = await this.projectService.fundProject(user, id, body);
    return ApiResponseDto.success(result, "Contribution verified and recorded successfully");
  }

  @Post(":id/apply")
  @ApiOperation({
    summary: "Apply for a team role or mentorship in a project",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Application submitted" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The role applied for is missing" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No project exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The application could not be submitted" })
  async applyToProject(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: ApplyToProjectBody,
  ): Promise<ApiResponseDto<ProjectApplicationResDto>> {
    const result = await this.projectService.applyToProject(user, id, body);
    return ApiResponseDto.success(result, "Application submitted successfully");
  }

  @Get(":id/applications")
  @ApiOperation({
    summary: "Get applicants for a project",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Applications for the project" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project applications could not be loaded" })
  async getApplications(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<ProjectApplicationResDto[]>> {
    const result = await this.projectService.getApplications(user, id);
    return ApiResponseDto.success(result, "Success");
  }

  @Get(":id/contributions")
  @ApiOperation({
    summary: "Get funding contributions / backers for a project",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Contributions for the project" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The project contributions could not be loaded" })
  async getContributions(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<ProjectContributionResDto[]>> {
    const result = await this.projectService.getContributions(user, id);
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
