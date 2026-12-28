import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { getAuditContext } from "src/core/audit/audit-context";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import {
  ALL_FACILITIES,
  BOOKING_CLOSURE_DEFAULT_REASON,
  BOOKING_NOT_FOUND_MESSAGE,
  CALL_OFF_DEFAULT_END_TIME,
  CALL_OFF_DEFAULT_START_TIME,
  DEFAULT_CANCELLATION_REASON,
  DEFAULT_JOINED_PLAYER_NAME,
  DEFAULT_SLOT_DURATION_MINUTES,
  DEFAULT_TEAMMATE_NAME,
  DEFAULT_HOST_NAME,
  MAX_ACTIVE_FUTURE_BOOKINGS,
  MAX_ADVANCE_BOOKING_DAYS,
  SPORTS_ADMIN_ONLY_MESSAGE,
  SPORTS_NOTIFICATION_SCREEN,
} from "../constants/sports.constants";
import { AddTeammateDto } from "../dto/request/add-teammate.req.dto";
import { CallOffDayDto } from "../dto/request/call-off-day.req.dto";
import { CancelBookingDto } from "../dto/request/cancel-booking.req.dto";
import { CreateBookingDto } from "../dto/request/create-booking.req.dto";
import { CreateFacilityDto } from "../dto/request/create-facility.req.dto";
import { QueryClosuresDto } from "../dto/request/query-closures.req.dto";
import { QueryFacilitiesDto } from "../dto/request/query-facilities.req.dto";
import { ReopenDayDto } from "../dto/request/reopen-day.req.dto";
import { UpdateFacilityTimingDto } from "../dto/request/update-facility-timing.req.dto";
import { CallOffDayResDto } from "../dto/response/call-off-day.res.dto";
import { FacilitySlotsResDto } from "../dto/response/facility-slots.res.dto";
import { ReopenDayResDto } from "../dto/response/reopen-day.res.dto";
import { SportsBookingPlayerResDto } from "../dto/response/sports-booking-player.res.dto";
import { SportsBookingWithPlayersResDto } from "../dto/response/sports-booking-with-players.res.dto";
import { SportsBookingResDto } from "../dto/response/sports-booking.res.dto";
import { SportsFacilityResDto } from "../dto/response/sports-facility.res.dto";
import { BookingStatus } from "../entity/enums/booking-status.enum";
import { PlayerRole } from "../entity/enums/player-role.enum";
import { SportsBookingPlayer } from "../entity/sports-booking-player.model";
import { SportsFacility } from "../entity/sports-facility.model";
import { isSportsAdmin } from "../helpers/sports-access.helper";
import { generateInviteCode, generatePlayerQrToken } from "../helpers/sports-code.helper";
import { daysBetweenIsoDates, getTodayIsoDate } from "../helpers/sports-date.helper";
import { buildSlotAvailability, findClosureCoveringSlot } from "../helpers/sports-slot.helper";
import { addMinutesToTime, normalizeTime, toHourMinuteKey } from "../helpers/sports-time.helper";
import { SportsMapper } from "../mapper/sports.mapper";
import { SportsDataService } from "./sports-data.service";
import { MySportsBookingResDto } from "../dto/response/my-sports-booking.res.dto";
import { PaginatedResult } from "src/core/common/types/pagination.types";
import { SportsFacilityClosureResDto } from "../dto/response/sports-facility-closure.res.dto";

@Injectable()
export class SportsService {
  private readonly logger = new Logger(SportsService.name);

  constructor(
    private readonly dataService: SportsDataService,
    private readonly notifications: NotificationService,
    private readonly tenantContext: TenantContextService,
  ) {}

  // ---------------- Facilities ----------------
  async getFacilities(query: QueryFacilitiesDto): Promise<PaginatedResult<SportsFacilityResDto>> {
    try {
      this.logger.debug(`Listing sports facilities: ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [facilities, total] = await this.dataService.findFacilitiesPage(namespace, query, toPageWindow(query));
      return paginated(facilities.map(SportsMapper.toFacilityResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, "SportsService.getFacilities", "Could not load the sports facilities");
    }
  }

  async getFacilityById(id: string): Promise<SportsFacilityResDto> {
    try {
      this.logger.debug(`Loading sports facility ${id}`);
      const namespace = this.tenantContext.getTenantId();
      const facility = await this.requireFacility(namespace, id);
      return SportsMapper.toFacilityResponse(facility);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsService.getFacilityById facilityId=${id}`, "Could not load the sports facility");
    }
  }

  // ---------------- Slot Availability Engine ----------------
  async getSlotAvailability(facilityId: string, date: string): Promise<FacilitySlotsResDto> {
    try {
      this.logger.debug(`Loading slot availability for facility ${facilityId} on ${date}`);
      const namespace = this.tenantContext.getTenantId();
      const facility = await this.requireFacility(namespace, facilityId);
      const bookings = await this.dataService.findActiveBookingsForFacilityDate(namespace, facilityId, date);
      const closures = await this.dataService.findClosuresForFacilityDate(namespace, facilityId, date);

      const slots = buildSlotAvailability(facility, bookings, closures, date, new Date());
      return { facility: SportsMapper.toFacilityResponse(facility), date, slots };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsService.getSlotAvailability facilityId=${facilityId} date=${date}`,
        "Could not load the slot availability",
      );
    }
  }

  // ---------------- Create Court Booking ----------------
  async createBooking(currentUser: JwtPayload, dto: CreateBookingDto): Promise<SportsBookingWithPlayersResDto> {
    try {
      this.logger.debug(`User ${currentUser.sub} is booking a court: ${JSON.stringify(redactSecrets(dto))}`);
      const namespace = this.tenantContext.getTenantId();
      const user = SportsMapper.toBookingActor(currentUser);
      const facility = await this.requireFacility(namespace, dto.facilityId);

      // 0. Enforce 2-Day Advance Booking Limit (can only book up to 2 days)
      const todayStr = getTodayIsoDate();
      const diffDays = daysBetweenIsoDates(todayStr, dto.bookingDate);
      if (diffDays < 0) {
        throw new HttpException("Cannot book slots in the past.", HttpStatus.BAD_REQUEST);
      }
      if (diffDays > MAX_ADVANCE_BOOKING_DAYS) {
        throw new HttpException(
          "Booking limit: Courts can only be booked up to 2 days in advance (Today and Tomorrow).",
          HttpStatus.BAD_REQUEST,
        );
      }

      // 1. Normalize time (e.g. "18:00" -> "18:00:00")
      const startTime = normalizeTime(dto.startTime);
      const endTime = dto.endTime
        ? normalizeTime(dto.endTime)
        : addMinutesToTime(startTime, facility.slotDurationMinutes || DEFAULT_SLOT_DURATION_MINUTES);

      // 1.1 Check facility closure / call-off on this date
      const closures = await this.dataService.findClosuresForFacilityDate(namespace, dto.facilityId, dto.bookingDate);
      const blockingClosure = findClosureCoveringSlot(closures, startTime);
      if (blockingClosure) {
        throw new HttpException(
          `Court bookings on ${dto.bookingDate} have been called off by administration: ${blockingClosure.reason || BOOKING_CLOSURE_DEFAULT_REASON}`,
          HttpStatus.BAD_REQUEST,
        );
      }

      // 2. Prevent Double-Booking Conflict
      const conflict = await this.dataService.checkSlotConflict(namespace, dto.facilityId, dto.bookingDate, startTime);
      if (conflict) {
        throw new HttpException(
          `This court is already reserved for ${toHourMinuteKey(startTime)} on ${dto.bookingDate}`,
          HttpStatus.CONFLICT,
        );
      }

      // 3. Fair-play: limit active future bookings
      const activeCount = await this.dataService.findUserActiveBookingsCount(namespace, user.id, getTodayIsoDate());
      if (activeCount >= MAX_ACTIVE_FUTURE_BOOKINGS) {
        throw new HttpException(
          "Fair play limit: You already have 3 active future bookings. Complete or cancel one first.",
          HttpStatus.BAD_REQUEST,
        );
      }

      // 4. Generate unique invite code (e.g. BADM-4921) and the host's QR pass
      const hostQrToken = generatePlayerQrToken();
      const booking = SportsMapper.toBookingEntity({
        campusId: namespace,
        facility,
        actor: user,
        bookingDate: dto.bookingDate,
        startTime,
        endTime,
        inviteCode: generateInviteCode(facility.sportType),
        qrToken: hostQrToken,
        isOpenGame: dto.isOpenGame,
        maxPlayers: dto.maxPlayers,
        notes: dto.notes,
      });

      // 5. Host player entry plus any teammates selected during booking, each with an individual QR pass
      const newPlayers: SportsBookingPlayer[] = [
        SportsMapper.toPlayerEntity({
          campusId: namespace,
          bookingId: booking.id,
          userId: user.id,
          userName: user.fullName || DEFAULT_HOST_NAME,
          userUsn: user.usn || null,
          role: PlayerRole.HOST,
          qrToken: hostQrToken,
          actorId: user.id,
        }),
      ];
      const hasTeammates = Boolean(dto.teammates && dto.teammates.length > 0);
      for (const teammate of dto.teammates ?? []) {
        if (!teammate.userId || teammate.userId === user.id) continue;
        newPlayers.push(
          SportsMapper.toPlayerEntity({
            campusId: namespace,
            bookingId: booking.id,
            userId: teammate.userId,
            userName: teammate.userName || DEFAULT_TEAMMATE_NAME,
            userUsn: teammate.userUsn || null,
            role: PlayerRole.PLAYER,
            qrToken: generatePlayerQrToken(),
            actorId: user.id,
          }),
        );
      }

      return await this.dataService.transaction(namespace, async (tx) => {
        const savedBooking = await tx.saveBooking(booking);
        const playersList = await tx.savePlayers(newPlayers);
        if (hasTeammates) {
          savedBooking.currentPlayersCount = playersList.length;
          await tx.saveBooking(savedBooking);
        }
        return SportsMapper.toCreatedBookingResponse(savedBooking, facility, playersList);
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsService.createBooking userId=${currentUser.sub} facilityId=${dto.facilityId}`,
        "Could not book the court",
      );
    }
  }

  // ---------------- Join Game By Code ----------------
  async joinGameByCode(currentUser: JwtPayload, inviteCode: string): Promise<SportsBookingWithPlayersResDto> {
    try {
      this.logger.debug(`User ${currentUser.sub} is joining a game with invite code ${inviteCode}`);
      const namespace = this.tenantContext.getTenantId();
      const user = SportsMapper.toBookingActor(currentUser);
      const booking = await this.dataService.findBookingByInviteCode(namespace, inviteCode);
      if (!booking) {
        throw new HttpException(`No game found with invitation code "${inviteCode}".`, HttpStatus.NOT_FOUND);
      }

      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new HttpException("This court booking is cancelled or already completed.", HttpStatus.BAD_REQUEST);
      }

      if (booking.currentPlayersCount >= booking.maxPlayers) {
        throw new HttpException("This match roster is already full.", HttpStatus.BAD_REQUEST);
      }

      // Check if already a member
      const existingPlayer = await this.dataService.findPlayer(namespace, booking.id, user.id);
      if (existingPlayer) {
        throw new HttpException("You are already registered in this game!", HttpStatus.CONFLICT);
      }

      // Add Player with their own verified QR Token
      const player = SportsMapper.toPlayerEntity({
        campusId: namespace,
        bookingId: booking.id,
        userId: user.id,
        userName: user.fullName || DEFAULT_JOINED_PLAYER_NAME,
        userUsn: user.usn || null,
        role: PlayerRole.PLAYER,
        qrToken: generatePlayerQrToken(),
        actorId: user.id,
      });

      const joined = await this.dataService.transaction(namespace, async (tx) => {
        await tx.savePlayer(player);
        booking.currentPlayersCount += 1;
        const updatedBooking = await tx.saveBooking(booking);
        const players = await tx.findPlayersByBookingId(booking.id);
        return SportsMapper.toBookingWithPlayersResponse(updatedBooking, players);
      });

      if (booking.userId !== user.id) {
        void this.notifications.notify({
          userIds: [booking.userId],
          category: NotificationCategory.SPORTS,
          type: NotificationType.SPORTS_PLAYER_JOINED,
          title: "Player joined your game",
          body: `${player.userName} joined your booking on ${booking.bookingDate}`,
          actorId: user.id,
          data: { screen: SPORTS_NOTIFICATION_SCREEN, bookingId: booking.id },
        });
      }

      return joined;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsService.joinGameByCode userId=${currentUser.sub} inviteCode=${inviteCode}`,
        "Could not join the game",
      );
    }
  }

  // ---------------- Add Teammate Manually ----------------
  async addTeammate(hostUserId: string, bookingId: string, dto: AddTeammateDto): Promise<SportsBookingPlayerResDto> {
    try {
      this.logger.debug(`User ${hostUserId} is adding a teammate to booking ${bookingId}: ${JSON.stringify(redactSecrets(dto))}`);
      const namespace = this.tenantContext.getTenantId();
      const booking = await this.dataService.findBookingById(namespace, bookingId);
      if (!booking) {
        throw new HttpException(BOOKING_NOT_FOUND_MESSAGE, HttpStatus.NOT_FOUND);
      }
      if (booking.userId !== hostUserId) {
        throw new HttpException("Only the booking host can add teammates directly.", HttpStatus.FORBIDDEN);
      }
      if (booking.currentPlayersCount >= booking.maxPlayers) {
        throw new HttpException("Match roster is already full.", HttpStatus.BAD_REQUEST);
      }

      const existingPlayer = await this.dataService.findPlayer(namespace, bookingId, dto.userId);
      if (existingPlayer) {
        throw new HttpException("Student is already in this team.", HttpStatus.CONFLICT);
      }

      const player = SportsMapper.toPlayerEntity({
        campusId: namespace,
        bookingId: booking.id,
        userId: dto.userId,
        userName: dto.userName,
        userUsn: dto.userUsn || null,
        role: PlayerRole.PLAYER,
        qrToken: generatePlayerQrToken(),
        actorId: hostUserId,
      });

      const savedPlayer = await this.dataService.transaction(namespace, async (tx) => {
        const saved = await tx.savePlayer(player);
        booking.currentPlayersCount += 1;
        await tx.saveBooking(booking);
        return saved;
      });

      void this.notifications.notify({
        userIds: [dto.userId],
        category: NotificationCategory.SPORTS,
        type: NotificationType.SPORTS_TEAMMATE_ADDED,
        title: "Added to a sports booking",
        body: `You were added to a game on ${booking.bookingDate} at ${booking.startTime?.slice(0, 5)}`,
        actorId: hostUserId,
        data: { screen: SPORTS_NOTIFICATION_SCREEN, bookingId: booking.id },
      });

      return SportsMapper.toPlayerResponse(savedPlayer);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsService.addTeammate bookingId=${bookingId} hostUserId=${hostUserId}`,
        "Could not add the teammate",
      );
    }
  }

  // ---------------- Get User's Bookings (Upcoming & Past) ----------------
  async getMyBookings(userId: string, query: PaginationQueryDto): Promise<PaginatedResult<MySportsBookingResDto>> {
    try {
      this.logger.debug(`User ${userId} is loading their court bookings: ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      // 1. Get all player records for this user (both as host and teammate)
      const playerRecords = await this.dataService.findUserPlayerRecords(namespace, userId);
      if (!playerRecords.length) {
        return paginated([], { page: query.page, limit: query.limit, total: 0 });
      }

      const myRecordByBookingId = new Map<string, SportsBookingPlayer>();
      for (const record of playerRecords) {
        if (!myRecordByBookingId.has(record.bookingId)) {
          myRecordByBookingId.set(record.bookingId, record);
        }
      }
      const bookingIds = Array.from(myRecordByBookingId.keys());
      const [bookings, total] = await this.dataService.findBookingsPageByIds(namespace, bookingIds, toPageWindow(query));

      // Map each booking with facility details and the specific user's QR pass
      const facilities = await this.dataService.findFacilities(namespace);
      const facilityMap = new Map(facilities.map((facility) => [facility.id, facility]));

      const pageBookingIds = bookings.map((booking) => booking.id);
      const allPlayers = await this.dataService.findPlayersByBookingIds(namespace, pageBookingIds);
      const playersByBookingId = new Map<string, SportsBookingPlayer[]>();
      for (const player of allPlayers) {
        const bookingPlayers = playersByBookingId.get(player.bookingId) ?? [];
        bookingPlayers.push(player);
        playersByBookingId.set(player.bookingId, bookingPlayers);
      }

      const items = bookings.map((booking) =>
        SportsMapper.toMyBookingResponse(
          booking,
          facilityMap.get(booking.facilityId),
          myRecordByBookingId.get(booking.id),
          playersByBookingId.get(booking.id) ?? [],
        ),
      );
      return paginated(items, { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsService.getMyBookings userId=${userId}`, "Could not load your bookings");
    }
  }

  // ---------------- Get Open Games ----------------
  async getOpenGames(query: PaginationQueryDto): Promise<PaginatedResult<SportsBookingResDto>> {
    try {
      this.logger.debug(`Loading open games: ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [openBookings, total] = await this.dataService.findOpenGamesPage(namespace, getTodayIsoDate(), toPageWindow(query));
      const facilities = await this.dataService.findFacilities(namespace);
      const facilityMap = new Map(facilities.map((facility) => [facility.id, facility]));

      const items = openBookings.map((booking) => SportsMapper.toOpenGameResponse(booking, facilityMap.get(booking.facilityId)));
      return paginated(items, { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, "SportsService.getOpenGames", "Could not load the open games");
    }
  }

  // ---------------- Cancel Booking ----------------
  async cancelBooking(userId: string, bookingId: string, dto?: CancelBookingDto): Promise<SportsBookingResDto> {
    try {
      this.logger.debug(`User ${userId} is cancelling booking ${bookingId}: ${JSON.stringify(redactSecrets(dto ?? {}))}`);
      const namespace = this.tenantContext.getTenantId();
      const booking = await this.dataService.findBookingById(namespace, bookingId);
      if (!booking) {
        throw new HttpException(BOOKING_NOT_FOUND_MESSAGE, HttpStatus.NOT_FOUND);
      }
      if (booking.userId !== userId) {
        throw new HttpException("Only the booking host can cancel this reservation.", HttpStatus.FORBIDDEN);
      }
      if (booking.status === BookingStatus.CANCELLED) {
        throw new HttpException("Booking is already cancelled.", HttpStatus.BAD_REQUEST);
      }

      booking.status = BookingStatus.CANCELLED;
      booking.cancellationReason = dto?.reason || DEFAULT_CANCELLATION_REASON;
      booking.updatedBy = userId;

      const saved = await this.dataService.saveBooking(namespace, booking);
      const players = await this.dataService.findPlayersByBookingId(namespace, bookingId);
      const recipientIds = players.map((player) => player.userId).filter((id) => id !== userId);
      if (recipientIds.length) {
        void this.notifications.notify({
          userIds: recipientIds,
          category: NotificationCategory.SPORTS,
          type: NotificationType.SPORTS_BOOKING_CANCELLED,
          title: "Sports booking cancelled",
          body: `A game on ${booking.bookingDate} was cancelled`,
          actorId: userId,
          data: { screen: SPORTS_NOTIFICATION_SCREEN, bookingId: booking.id },
        });
      }
      return SportsMapper.toBookingResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsService.cancelBooking bookingId=${bookingId} userId=${userId}`, "Could not cancel the booking");
    }
  }

  // ---------------- Admin: Create Facility ----------------
  async createFacility(currentUser: JwtPayload, dto: CreateFacilityDto): Promise<SportsFacilityResDto> {
    try {
      this.logger.debug(`User ${currentUser.sub} is creating a sports facility: ${JSON.stringify(redactSecrets(dto))}`);
      this.assertSportsAdmin(currentUser);
      const namespace = this.tenantContext.getTenantId();
      const facility = SportsMapper.toFacilityEntity(dto, namespace, currentUser.sub);
      const saved = await this.dataService.saveFacility(namespace, facility);
      return SportsMapper.toFacilityResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsService.createFacility userId=${currentUser.sub}`, "Could not create the sports facility");
    }
  }

  // ---------------- Admin: Call Off Day ----------------
  async callOffDay(currentUser: JwtPayload, dto: CallOffDayDto): Promise<CallOffDayResDto> {
    try {
      this.logger.debug(`User ${currentUser.sub} is calling off court bookings: ${JSON.stringify(redactSecrets(dto))}`);
      this.assertSportsAdmin(currentUser);
      const namespace = this.tenantContext.getTenantId();
      const facilities =
        dto.facilityId === ALL_FACILITIES
          ? await this.dataService.findFacilities(namespace)
          : [await this.requireFacility(namespace, dto.facilityId)];

      if (!facilities.length) {
        throw new HttpException("No facilities found to call off.", HttpStatus.NOT_FOUND);
      }

      const startTime = dto.startTime ? normalizeTime(dto.startTime) : CALL_OFF_DEFAULT_START_TIME;
      const endTime = dto.endTime ? normalizeTime(dto.endTime) : CALL_OFF_DEFAULT_END_TIME;

      const closures = facilities.map((facility) =>
        SportsMapper.toClosureEntity(namespace, facility.id, dto.closureDate, startTime, endTime, dto.reason, currentUser.sub),
      );
      const actorId = getAuditContext().userId ?? currentUser.sub;
      await this.dataService.transaction(namespace, async (tx) => {
        // Remove existing closures for this date first to avoid duplicates
        await tx.softDeleteClosuresForFacilityDate(dto.facilityId, dto.closureDate, actorId);
        await tx.saveClosures(closures);
      });

      return {
        message: `Bookings for ${dto.closureDate} called off successfully (${facilities.length} court(s)).`,
        closuresCount: facilities.length,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsService.callOffDay userId=${currentUser.sub} facilityId=${dto.facilityId} closureDate=${dto.closureDate}`,
        "Could not call off the court bookings",
      );
    }
  }

  // ---------------- Admin: Reopen Day ----------------
  async reopenDay(currentUser: JwtPayload, dto: ReopenDayDto): Promise<ReopenDayResDto> {
    try {
      this.logger.debug(`User ${currentUser.sub} is reopening court bookings: ${JSON.stringify(redactSecrets(dto))}`);
      this.assertSportsAdmin(currentUser);
      const namespace = this.tenantContext.getTenantId();
      const actorId = getAuditContext().userId ?? currentUser.sub;
      const count = await this.dataService.transaction(namespace, (tx) =>
        tx.softDeleteClosuresForFacilityDate(dto.facilityId, dto.closureDate, actorId),
      );
      return {
        message: `Bookings resumed successfully for ${dto.closureDate}.`,
        reopenedCount: count,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsService.reopenDay userId=${currentUser.sub} facilityId=${dto.facilityId} closureDate=${dto.closureDate}`,
        "Could not reopen the court bookings",
      );
    }
  }

  // ---------------- Admin: Get Closures ----------------
  async getClosures(currentUser: JwtPayload, query: QueryClosuresDto): Promise<PaginatedResult<SportsFacilityClosureResDto>> {
    try {
      this.logger.debug(`User ${currentUser.sub} is listing court closures: ${JSON.stringify(redactSecrets(query))}`);
      this.assertSportsAdmin(currentUser);
      const namespace = this.tenantContext.getTenantId();
      const [closures, total] = await this.dataService.findClosuresPage(namespace, query, toPageWindow(query));
      return paginated(closures.map(SportsMapper.toClosureResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsService.getClosures userId=${currentUser.sub}`, "Could not load the court closures");
    }
  }

  // ---------------- Admin: Update Facility Timing ----------------
  async updateFacilityTiming(
    currentUser: JwtPayload,
    facilityId: string,
    dto: UpdateFacilityTimingDto,
  ): Promise<SportsFacilityResDto> {
    try {
      this.logger.debug(
        `User ${currentUser.sub} is updating timings of facility ${facilityId}: ${JSON.stringify(redactSecrets(dto))}`,
      );
      this.assertSportsAdmin(currentUser);
      const namespace = this.tenantContext.getTenantId();
      const facility = await this.requireFacility(namespace, facilityId);

      if (dto.openingTime) {
        facility.openingTime = normalizeTime(dto.openingTime);
      }
      if (dto.closingTime) {
        facility.closingTime = normalizeTime(dto.closingTime);
      }
      if (dto.slotDurationMinutes) {
        facility.slotDurationMinutes = dto.slotDurationMinutes;
      }
      facility.updatedBy = currentUser.sub;

      const saved = await this.dataService.saveFacility(namespace, facility);
      return SportsMapper.toFacilityResponse(saved);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsService.updateFacilityTiming facilityId=${facilityId} userId=${currentUser.sub}`,
        "Could not update the facility timings",
      );
    }
  }

  private async requireFacility(namespace: string, id: string): Promise<SportsFacility> {
    try {
      this.logger.debug(`Loading sports facility ${id} on ${namespace}`);
      const facility = await this.dataService.findFacilityById(namespace, id);
      if (!facility) {
        throw new HttpException(`Sports facility with id ${id} not found`, HttpStatus.NOT_FOUND);
      }
      return facility;
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsService.requireFacility facilityId=${id} namespace=${namespace}`, "Could not load the sports facility");
    }
  }

  private assertSportsAdmin(currentUser: JwtPayload): void {
    if (!isSportsAdmin(currentUser.roles)) {
      throw new HttpException(SPORTS_ADMIN_ONLY_MESSAGE, HttpStatus.FORBIDDEN);
    }
  }
}
