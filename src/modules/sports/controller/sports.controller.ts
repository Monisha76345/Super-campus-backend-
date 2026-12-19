import {
  Body,
  Controller,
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
import { AddTeammateDto } from "../dto/request/add-teammate.req.dto";
import { CallOffDayDto } from "../dto/request/call-off-day.req.dto";
import { CancelBookingDto } from "../dto/request/cancel-booking.req.dto";
import { CreateBookingDto } from "../dto/request/create-booking.req.dto";
import { CreateFacilityDto } from "../dto/request/create-facility.req.dto";
import { JoinWithCodeDto } from "../dto/request/join-with-code.req.dto";
import { QueryClosuresDto } from "../dto/request/query-closures.req.dto";
import { QueryFacilitiesDto } from "../dto/request/query-facilities.req.dto";
import { QuerySlotsDto } from "../dto/request/query-slots.req.dto";
import { ReopenDayDto } from "../dto/request/reopen-day.req.dto";
import { UpdateFacilityTimingDto } from "../dto/request/update-facility-timing.req.dto";
import { CallOffDayResDto } from "../dto/response/call-off-day.res.dto";
import { FacilitySlotsResDto } from "../dto/response/facility-slots.res.dto";
import { ReopenDayResDto } from "../dto/response/reopen-day.res.dto";
import { SportsBookingPlayerResDto } from "../dto/response/sports-booking-player.res.dto";
import { SportsBookingWithPlayersResDto } from "../dto/response/sports-booking-with-players.res.dto";
import { SportsBookingResDto } from "../dto/response/sports-booking.res.dto";
import { SportsFacilityResDto } from "../dto/response/sports-facility.res.dto";
import { SportsService } from "../service/sports.service";
import { MySportsBookingResDto } from "../dto/response/my-sports-booking.res.dto";
import { SportsFacilityClosureResDto } from "../dto/response/sports-facility-closure.res.dto";

@ApiTags("Sports")
@ApiBearerAuth()
@Controller("sports")
export class SportsController {
  constructor(private readonly sportsService: SportsService) {}

  @Get("facilities")
  @ApiOperation({ summary: "List all bookable campus sports facilities & courts" })
  @ApiResponse({ status: HttpStatus.OK, description: "Facilities retrieved; pagination is in metadata.pagination", type: [SportsFacilityResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid query parameters" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load the sports facilities" })
  async getFacilities(
    @Query() query: QueryFacilitiesDto,
  ): Promise<ApiResponseDto<SportsFacilityResDto[]>> {
    const facilities = await this.sportsService.getFacilities(query);
    return ApiResponseDto.success(facilities, "Facilities retrieved successfully");
  }

  @Get("facilities/:id")
  @ApiOperation({ summary: "Get sports facility details" })
  @ApiResponse({ status: HttpStatus.OK, description: "Facility retrieved", type: SportsFacilityResDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Sports facility not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load the sports facility" })
  async getFacility(
    @Param("id") id: string,
  ): Promise<ApiResponseDto<SportsFacilityResDto>> {
    const facility = await this.sportsService.getFacilityById(id);
    return ApiResponseDto.success(facility, "Facility retrieved successfully");
  }

  @Get("facilities/:id/slots")
  @ApiOperation({ summary: "Get slot availability for a facility on a specific date" })
  @ApiResponse({ status: HttpStatus.OK, description: "Slot availability retrieved", type: FacilitySlotsResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "date is missing or not in YYYY-MM-DD format" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Sports facility not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load the slot availability" })
  async getSlotAvailability(
    @Param("id") id: string,
    @Query() query: QuerySlotsDto,
  ): Promise<ApiResponseDto<FacilitySlotsResDto>> {
    const availability = await this.sportsService.getSlotAvailability(id, query.date);
    return ApiResponseDto.success(availability, "Slot availability retrieved successfully");
  }

  @Post("bookings")
  @ApiOperation({ summary: "Book a court slot with optional teammate open-game flag" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Court booked", type: SportsBookingWithPlayersResDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Invalid body, date in the past or beyond the advance limit, day called off, or fair-play limit reached",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Sports facility not found" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "The court is already reserved for this slot" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not book the court" })
  async createBooking(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateBookingDto,
  ): Promise<ApiResponseDto<SportsBookingWithPlayersResDto>> {
    const booking = await this.sportsService.createBooking(user, body);
    return ApiResponseDto.success(booking, "Court booked successfully! Game on.");
  }

  @Get("bookings/my")
  @ApiOperation({ summary: "Get user's court bookings with individual digital QR passes" })
  @ApiResponse({ status: HttpStatus.OK, description: "My bookings retrieved; pagination is in metadata.pagination", type: [MySportsBookingResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid page or limit" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load your bookings" })
  async getMyBookings(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<MySportsBookingResDto[]>> {
    const bookings = await this.sportsService.getMyBookings(user.sub, query);
    return ApiResponseDto.success(bookings, "My bookings retrieved successfully");
  }

  @Post("bookings/join-code")
  @ApiOperation({ summary: "Join a game using a 6-digit invitation code" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Joined the game roster", type: SportsBookingWithPlayersResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body, booking not active, or roster full" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No game found with this invitation code" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "Caller is already registered in this game" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not join the game" })
  async joinGameByCode(
    @CurrentUser() user: JwtPayload,
    @Body() body: JoinWithCodeDto,
  ): Promise<ApiResponseDto<SportsBookingWithPlayersResDto>> {
    const joined = await this.sportsService.joinGameByCode(user, body.inviteCode);
    return ApiResponseDto.success(
      joined,
      "You have joined the game roster! Your QR entry pass is ready.",
    );
  }

  @Post("bookings/:id/players")
  @ApiOperation({ summary: "Host adds a teammate directly to the booking roster" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Teammate added", type: SportsBookingPlayerResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body or roster full" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not the booking host" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Booking not found" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "Student is already in this team" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not add the teammate" })
  async addTeammate(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: AddTeammateDto,
  ): Promise<ApiResponseDto<SportsBookingPlayerResDto>> {
    const player = await this.sportsService.addTeammate(user.sub, id, body);
    return ApiResponseDto.success(
      player,
      "Teammate added successfully to booking roster",
    );
  }

  @Get("open-games")
  @ApiOperation({ summary: "Discover campus games looking for players" })
  @ApiResponse({ status: HttpStatus.OK, description: "Open games retrieved; pagination is in metadata.pagination", type: [SportsBookingResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid page or limit" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load the open games" })
  async getOpenGames(@Query() query: PaginationQueryDto): Promise<ApiResponseDto<SportsBookingResDto[]>> {
    const games = await this.sportsService.getOpenGames(query);
    return ApiResponseDto.success(games, "Open games retrieved successfully");
  }

  @Post("bookings/:id/cancel")
  @ApiOperation({ summary: "Cancel a court reservation" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Booking cancelled", type: SportsBookingResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body or booking already cancelled" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not the booking host" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Booking not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not cancel the booking" })
  async cancelBooking(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: CancelBookingDto,
  ): Promise<ApiResponseDto<SportsBookingResDto>> {
    const cancelled = await this.sportsService.cancelBooking(user.sub, id, body);
    return ApiResponseDto.success(cancelled, "Booking cancelled successfully");
  }

  @Post("admin/facilities")
  @ApiOperation({ summary: "Staff / Sports Admin: Register new court or ground" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Sports facility created", type: SportsFacilityResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a campus administrator" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not create the sports facility" })
  async createFacility(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateFacilityDto,
  ): Promise<ApiResponseDto<SportsFacilityResDto>> {
    const facility = await this.sportsService.createFacility(user, body);
    return ApiResponseDto.success(facility, "Sports facility created successfully");
  }

  @Post("admin/call-off")
  @ApiOperation({ summary: "Admin: Call off court bookings for a day (e.g. rain, maintenance)" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Bookings called off", type: CallOffDayResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a campus administrator" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Sports facility not found or no facilities to call off" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not call off the court bookings" })
  async callOffDay(
    @CurrentUser() user: JwtPayload,
    @Body() body: CallOffDayDto,
  ): Promise<ApiResponseDto<CallOffDayResDto>> {
    const res = await this.sportsService.callOffDay(user, body);
    return ApiResponseDto.success(res, res.message);
  }

  @Post("admin/reopen")
  @ApiOperation({ summary: "Admin: Reopen court bookings for a previously called-off day" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Bookings reopened", type: ReopenDayResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a campus administrator" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not reopen the court bookings" })
  async reopenDay(
    @CurrentUser() user: JwtPayload,
    @Body() body: ReopenDayDto,
  ): Promise<ApiResponseDto<ReopenDayResDto>> {
    const res = await this.sportsService.reopenDay(user, body);
    return ApiResponseDto.success(res, res.message);
  }

  @Get("admin/closures")
  @ApiOperation({ summary: "Admin: List current facility closures & called-off dates" })
  @ApiResponse({ status: HttpStatus.OK, description: "Closures retrieved; pagination is in metadata.pagination", type: [SportsFacilityClosureResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid query parameters" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a campus administrator" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not load the court closures" })
  async getClosures(
    @CurrentUser() user: JwtPayload,
    @Query() query: QueryClosuresDto,
  ): Promise<ApiResponseDto<SportsFacilityClosureResDto[]>> {
    const closures = await this.sportsService.getClosures(user, query);
    return ApiResponseDto.success(closures, "Closures retrieved successfully");
  }

  @Patch("admin/facilities/:id/timing")
  @ApiOperation({ summary: "Admin: Update court operational timings or add extra slot timings" })
  @ApiResponse({ status: HttpStatus.OK, description: "Facility timings updated", type: SportsFacilityResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid body" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Caller is not a campus administrator" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Sports facility not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Could not update the facility timings" })
  async updateFacilityTiming(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: UpdateFacilityTimingDto,
  ): Promise<ApiResponseDto<SportsFacilityResDto>> {
    const updated = await this.sportsService.updateFacilityTiming(user, id, body);
    return ApiResponseDto.success(
      updated,
      "Facility timings updated successfully! New slots are live.",
    );
  }
}
