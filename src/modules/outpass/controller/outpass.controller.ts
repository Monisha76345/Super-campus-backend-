import { Body, Controller, Get, HttpStatus, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { ROLES } from "src/core/common/constants/roles";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { Roles } from "src/core/common/decorators/roles.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { CreateOutpassReqDto } from "../dto/request/create-outpass.req.dto";
import { GateScanReqDto } from "../dto/request/gate-scan.req.dto";
import { UpdateOutpassStatusReqDto } from "../dto/request/update-outpass-status.req.dto";
import { GateScanResDto } from "../dto/response/gate-scan.res.dto";
import { OutpassPrefillResDto } from "../dto/response/outpass-prefill.res.dto";
import { OutpassResDto } from "../dto/response/outpass.res.dto";
import { OutpassService } from "../service/outpass.service";

@ApiTags("Outpass")
@ApiBearerAuth()
@Controller("outpass")
export class OutpassController {
  constructor(private readonly outpassService: OutpassService) {}

  @Get("prefill")
  @Roles(ROLES.STUDENT)
  @ApiOperation({
    summary: "Prefill outpass form fields from campus directory (parent phone, hostelite status)",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Prefill details loaded", type: OutpassPrefillResDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a student" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "User account not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load your outpass details" })
  async getPrefill(@CurrentUser() user: JwtPayload): Promise<ApiResponseDto<OutpassPrefillResDto>> {
    const data = await this.outpassService.getPrefill(user.sub);
    return ApiResponseDto.success(data, "Success");
  }

  @Post()
  @Roles(ROLES.STUDENT)
  @ApiOperation({ summary: "Create an outpass request (Hostelite student only)" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Outpass request submitted", type: OutpassResDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Invalid body, invalid or reversed departure/return times, or the student is not a hostelite",
  })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a student" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "User account not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not create the outpass request" })
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateOutpassReqDto,
  ): Promise<ApiResponseDto<OutpassResDto>> {
    const data = await this.outpassService.create(user.sub, body);
    return ApiResponseDto.success(data, "Outpass request submitted successfully");
  }

  @Get("my-requests")
  @Roles(ROLES.STUDENT)
  @ApiOperation({ summary: "Get all outpass requests for the logged-in student" })
  @ApiResponse({ status: HttpStatus.OK, description: "Student outpass requests; pagination is in metadata.pagination", type: [OutpassResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid page or limit" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a student" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load your outpass requests" })
  async getMyRequests(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<OutpassResDto[]>> {
    const data = await this.outpassService.getMyRequests(user.sub, query);
    return ApiResponseDto.success(data, "Success");
  }

  @Get("admin/requests")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN)
  @ApiOperation({ summary: "Get all outpass requests across the campus (Warden / Super Admin)" })
  @ApiResponse({ status: HttpStatus.OK, description: "Campus outpass requests; pagination is in metadata.pagination", type: [OutpassResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid page or limit" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a warden or admin" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load the outpass requests" })
  async getAdminRequests(@Query() query: PaginationQueryDto): Promise<ApiResponseDto<OutpassResDto[]>> {
    const data = await this.outpassService.getAdminRequests(query);
    return ApiResponseDto.success(data, "Success");
  }

  @Get(":id")
  @ApiOperation({ summary: "Get details of a specific outpass request" })
  @ApiResponse({ status: HttpStatus.OK, description: "Outpass request details", type: OutpassResDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Outpass request not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load the outpass" })
  async getById(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<OutpassResDto>> {
    const data = await this.outpassService.getById(user.sub, id);
    return ApiResponseDto.success(data, "Success");
  }

  @Patch(":id/cancel")
  @ApiOperation({ summary: "Cancel a pending outpass request" })
  @ApiResponse({ status: HttpStatus.OK, description: "Outpass cancelled", type: OutpassResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Outpass belongs to another student or is no longer pending" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Outpass request not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not cancel the outpass" })
  async cancel(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<OutpassResDto>> {
    const data = await this.outpassService.cancel(user.sub, id);
    return ApiResponseDto.success(data, "Outpass cancelled successfully");
  }

  @Patch(":id/review")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN)
  @ApiOperation({ summary: "Approve or reject an outpass request (Warden / Super Admin)" })
  @ApiResponse({ status: HttpStatus.OK, description: "Outpass status updated", type: OutpassResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body or the outpass request is no longer pending" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a warden or admin" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Outpass request not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not review the outpass" })
  async review(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: UpdateOutpassStatusReqDto,
  ): Promise<ApiResponseDto<OutpassResDto>> {
    const data = await this.outpassService.review(user.sub, id, body);
    return ApiResponseDto.success(data, "Outpass status updated successfully");
  }

  @Post("gate-scan")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN, ROLES.STUDENT)
  @ApiOperation({ summary: "Scan student QR code at gate for exit/entry with automated parent SMS alert" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Gate scan logged", type: GateScanResDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Invalid body or the outpass status does not allow this exit/entry scan",
  })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not allowed to scan outpasses" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No outpass matches the scanned QR token" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not record the gate scan" })
  async gateScan(
    @CurrentUser() user: JwtPayload,
    @Body() body: GateScanReqDto,
  ): Promise<ApiResponseDto<GateScanResDto>> {
    const data = await this.outpassService.gateScan(user.sub, body);
    return ApiResponseDto.success(data, "Gate scan logged and parent notified via SMS");
  }
}
