import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { ROLES } from "src/core/common/constants/roles";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { Roles } from "src/core/common/decorators/roles.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { MODERATION_API_DOCS } from "../constants/moderation.constants";
import { BlockUserReqDto } from "../dto/request/block-user.req.dto";
import { CreateModerationReportReqDto } from "../dto/request/create-moderation-report.req.dto";
import { ModerationReportQueryDto } from "../dto/request/moderation-report-query.req.dto";
import { ResolveModerationReportReqDto } from "../dto/request/resolve-moderation-report.req.dto";
import { ModerationReportResDto } from "../dto/response/moderation-report.res.dto";
import { UnblockUserResDto } from "../dto/response/unblock-user.res.dto";
import { UserBlockResDto } from "../dto/response/user-block.res.dto";
import { ModerationService } from "../service/moderation.service";

@ApiTags("Moderation")
@ApiBearerAuth()
@Controller("moderation")
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Post("reports")
  @ApiOperation({
    summary: "Report inappropriate content or an abusive user",
    description: "Submits a report to campus moderators and optionally blocks the reported author.",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Report submitted", type: ModerationReportResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: MODERATION_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: MODERATION_API_DOCS.TARGET_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: MODERATION_API_DOCS.CONFLICT_REPORT })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: MODERATION_API_DOCS.SERVER_ERROR })
  async createReport(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateModerationReportReqDto,
  ): Promise<ApiResponseDto<ModerationReportResDto>> {
    const result = await this.moderation.createReport(user, body);
    return ApiResponseDto.success(result, "Report submitted successfully");
  }

  @Get("reports/my")
  @ApiOperation({ summary: "List moderation reports submitted by the caller" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of the caller's reports", type: [ModerationReportResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: MODERATION_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: MODERATION_API_DOCS.SERVER_ERROR })
  async listMyReports(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<ModerationReportResDto[]>> {
    const result = await this.moderation.listMyReports(user, query);
    return ApiResponseDto.success(result, "Reports retrieved successfully");
  }

  @Get("reports")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({ summary: "Admin only: List content moderation reports for review" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of moderation reports", type: [ModerationReportResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: MODERATION_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: MODERATION_API_DOCS.ADMIN_FORBIDDEN })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: MODERATION_API_DOCS.SERVER_ERROR })
  async listReports(
    @CurrentUser() user: JwtPayload,
    @Query() query: ModerationReportQueryDto,
  ): Promise<ApiResponseDto<ModerationReportResDto[]>> {
    const result = await this.moderation.listReports(user, query);
    return ApiResponseDto.success(result, "Moderation reports retrieved");
  }

  @Patch("reports/:id")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({
    summary: "Admin only: Review a report and remove content or suspend the offending user",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Report updated", type: ModerationReportResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: MODERATION_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: MODERATION_API_DOCS.ADMIN_FORBIDDEN })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: MODERATION_API_DOCS.REPORT_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: MODERATION_API_DOCS.SERVER_ERROR })
  async resolveReport(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: ResolveModerationReportReqDto,
  ): Promise<ApiResponseDto<ModerationReportResDto>> {
    const result = await this.moderation.resolveReport(user, id, body);
    return ApiResponseDto.success(result, "Moderation report updated");
  }

  @Get("blocks")
  @ApiOperation({ summary: "List users currently blocked by the caller" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of blocked users", type: [UserBlockResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: MODERATION_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: MODERATION_API_DOCS.SERVER_ERROR })
  async listBlockedUsers(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<UserBlockResDto[]>> {
    const result = await this.moderation.listBlockedUsers(user, query);
    return ApiResponseDto.success(result, "Blocked users retrieved");
  }

  @Post("blocks")
  @ApiOperation({ summary: "Block an abusive user so their content and messages are hidden" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "User blocked", type: UserBlockResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: MODERATION_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: MODERATION_API_DOCS.USER_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: MODERATION_API_DOCS.SERVER_ERROR })
  async blockUser(
    @CurrentUser() user: JwtPayload,
    @Body() body: BlockUserReqDto,
  ): Promise<ApiResponseDto<UserBlockResDto>> {
    const result = await this.moderation.blockUser(user, body);
    return ApiResponseDto.success(result, "User blocked successfully");
  }

  @Delete("blocks/:blockedUserId")
  @ApiOperation({ summary: "Unblock a previously blocked user" })
  @ApiResponse({ status: HttpStatus.OK, description: "User unblocked", type: UnblockUserResDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: MODERATION_API_DOCS.USER_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: MODERATION_API_DOCS.SERVER_ERROR })
  async unblockUser(
    @CurrentUser() user: JwtPayload,
    @Param("blockedUserId") blockedUserId: string,
  ): Promise<ApiResponseDto<UnblockUserResDto>> {
    const result = await this.moderation.unblockUser(user, blockedUserId);
    return ApiResponseDto.success(result, "User unblocked successfully");
  }
}
