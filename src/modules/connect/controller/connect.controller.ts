import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RolesGuard } from "src/core/auth/guards/roles.guard";
import { ROLES } from "src/core/common/constants/roles";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { Roles } from "src/core/common/decorators/roles.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { CONNECT_API_DOCS } from "../constants/connect.constants";
import { ConnectService } from "../service/connect.service";
import { CreateEventReqDto } from "../dto/request/create-event.req.dto";
import { CreateClubReqDto } from "../dto/request/create-club.req.dto";
import { CreateOpportunityReqDto } from "../dto/request/create-opportunity.req.dto";
import { MemberListQueryDto } from "../dto/request/member-list-query.req.dto";
import { OpportunityListQueryDto } from "../dto/request/opportunity-list-query.req.dto";
import { RespondConnectionReqDto } from "../dto/request/respond-connection.req.dto";
import { CampusEventResDto } from "../dto/response/campus-event.res.dto";
import { CampusClubResDto } from "../dto/response/campus-club.res.dto";
import { CampusOpportunityResDto } from "../dto/response/campus-opportunity.res.dto";
import { ConnectMemberResDto } from "../dto/response/connect-member.res.dto";
import { ConnectionActionResDto } from "../dto/response/connection-action.res.dto";
import { IncomingConnectionResDto } from "../dto/response/incoming-connection.res.dto";

@ApiTags("Connect")
@ApiBearerAuth()
@Controller("connect")
export class ConnectController {
  constructor(private readonly connectService: ConnectService) {}

  @Get("events")
  @ApiOperation({ summary: "List upcoming campus events" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of events, earliest start first", type: [CampusEventResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.INVALID_PAGINATION })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getEvents(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user?: JwtPayload,
  ): Promise<ApiResponseDto<CampusEventResDto[]>> {
    const result = await this.connectService.getEvents(query, user?.sub);
    return ApiResponseDto.success(result, "Events retrieved");
  }

  @Post("events")
  @ApiOperation({ summary: "Publish a new campus event" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.INVALID_EVENT_TIMES })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async createEvent(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateEventReqDto,
  ): Promise<ApiResponseDto<CampusEventResDto>> {
    const event = await this.connectService.createEvent(user.sub, body);
    return ApiResponseDto.success(event, "Event published successfully");
  }

  @Get("clubs")
  @ApiOperation({ summary: "List active campus clubs" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of active clubs, most members first", type: [CampusClubResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.INVALID_PAGINATION })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getClubs(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user?: JwtPayload,
  ): Promise<ApiResponseDto<CampusClubResDto[]>> {
    const result = await this.connectService.getClubs(query, user?.sub);
    return ApiResponseDto.success(result, "Clubs retrieved");
  }

  @Post("clubs")
  @ApiOperation({ summary: "Register and publish a new campus club" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async createClub(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateClubReqDto,
  ): Promise<ApiResponseDto<CampusClubResDto>> {
    const club = await this.connectService.createClub(user.sub, body);
    return ApiResponseDto.success(club, "Club created successfully");
  }

  @Get("clubs/:id")
  @ApiOperation({ summary: "Get detailed profile and members of a campus club" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: CONNECT_API_DOCS.CLUB_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getClubDetails(
    @Param("id") id: string,
    @CurrentUser() user?: JwtPayload,
  ): Promise<ApiResponseDto<CampusClubResDto>> {
    const club = await this.connectService.getClubDetails(id, user?.sub);
    return ApiResponseDto.success(club, "Club details retrieved");
  }

  @Post("clubs/:id/join")
  @ApiOperation({ summary: "Join or leave a campus club" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: CONNECT_API_DOCS.CLUB_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async toggleJoinClub(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<ApiResponseDto<CampusClubResDto>> {
    const updated = await this.connectService.toggleJoinClub(id, user);
    return ApiResponseDto.success(updated, "Club membership updated");
  }

  @Delete("clubs/:id")
  @UseGuards(RolesGuard)
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({ summary: "Delete (deactivate) a campus club (admin only)" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: CONNECT_API_DOCS.CLUB_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async deleteClub(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<ApiResponseDto<{ deleted: boolean }>> {
    const result = await this.connectService.deleteClub(id, user.sub);
    return ApiResponseDto.success(result, "Club deleted successfully");
  }

  @Get("opportunities")
  @ApiOperation({ summary: "List internships and job opportunities" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of opportunities, newest first", type: [CampusOpportunityResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.INVALID_OPPORTUNITY_QUERY })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getOpportunities(
    @Query() query: OpportunityListQueryDto,
    @CurrentUser() user?: JwtPayload,
  ): Promise<ApiResponseDto<CampusOpportunityResDto[]>> {
    const result = await this.connectService.getOpportunities(query, user?.sub);
    return ApiResponseDto.success(result, "Opportunities retrieved");
  }

  @Post("opportunities")
  @ApiOperation({ summary: "Publish a new campus internship or job opportunity" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async createOpportunity(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateOpportunityReqDto,
  ): Promise<ApiResponseDto<CampusOpportunityResDto>> {
    const opp = await this.connectService.createOpportunity(user.sub, body);
    return ApiResponseDto.success(opp, "Opportunity published successfully");
  }

  @Get("members")
  @ApiOperation({ summary: "Discover campus members, alumni, students, and faculty" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of members, by full name", type: [ConnectMemberResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.INVALID_MEMBER_QUERY })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getMembers(
    @CurrentUser() user: JwtPayload,
    @Query() query: MemberListQueryDto,
  ): Promise<ApiResponseDto<ConnectMemberResDto[]>> {
    const result = await this.connectService.getMembers(query, user?.sub);
    return ApiResponseDto.success(result, "Members retrieved");
  }

  @Get("members/:userId")
  @ApiOperation({ summary: "Get dynamic details for a single campus member" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: CONNECT_API_DOCS.MEMBER_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getMember(
    @CurrentUser() user: JwtPayload,
    @Param("userId") targetUserId: string,
  ): Promise<ApiResponseDto<ConnectMemberResDto>> {
    const member = await this.connectService.getMemberById(user.sub, targetUserId);
    return ApiResponseDto.success(member, "Member profile retrieved");
  }

  @Post("members/:userId/connect")
  @ApiOperation({ summary: "Send a connection request to a campus member" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.CANNOT_CONNECT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: CONNECT_API_DOCS.MEMBER_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async connectWithMember(
    @CurrentUser() user: JwtPayload,
    @Param("userId") targetUserId: string,
  ): Promise<ApiResponseDto<ConnectionActionResDto>> {
    const result = await this.connectService.connectWithMember(user.sub, targetUserId);
    return ApiResponseDto.success(result, result.message);
  }

  @Get("requests/incoming")
  @ApiOperation({ summary: "Get pending incoming connection requests for current user" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of pending requests, newest first", type: [IncomingConnectionResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.INVALID_PAGINATION })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getIncomingRequests(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<IncomingConnectionResDto[]>> {
    const result = await this.connectService.getIncomingRequests(user.sub, query);
    return ApiResponseDto.success(result, "Incoming connection requests retrieved");
  }

  @Post("requests/:connectionId/respond")
  @ApiOperation({ summary: "Accept or decline a connection request" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.NOT_RECIPIENT })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: CONNECT_API_DOCS.REQUEST_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async respondToRequest(
    @CurrentUser() user: JwtPayload,
    @Param("connectionId") connectionId: string,
    @Body() body: RespondConnectionReqDto,
  ): Promise<ApiResponseDto<ConnectionActionResDto>> {
    const result = await this.connectService.respondToConnectionRequest(
      user.sub,
      connectionId,
      body.action,
    );
    return ApiResponseDto.success(result, result.message);
  }

  @Get("connections/mine")
  @ApiOperation({ summary: "Get current user's accepted connections network" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of accepted connections, newest first", type: [ConnectMemberResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: CONNECT_API_DOCS.INVALID_PAGINATION })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: CONNECT_API_DOCS.SERVER_ERROR })
  async getMyConnections(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<ConnectMemberResDto[]>> {
    const result = await this.connectService.getMyConnections(user.sub, query);
    return ApiResponseDto.success(result, "Connections network retrieved");
  }
}
