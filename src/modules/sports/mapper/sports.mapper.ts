import { v4 as uuidv4 } from "uuid";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import {
  DEFAULT_CLOSING_TIME,
  DEFAULT_HOST_NAME,
  DEFAULT_MAX_PLAYERS,
  DEFAULT_OPENING_TIME,
  DEFAULT_SLOT_DURATION_MINUTES,
  FALLBACK_FACILITY_LOCATION,
  FALLBACK_FACILITY_NAME,
  FALLBACK_SPORT_TYPE,
  FALLBACK_VENUE_TYPE,
} from "../constants/sports.constants";
import { CreateFacilityDto } from "../dto/request/create-facility.req.dto";
import { MySportsBookingResDto } from "../dto/response/my-sports-booking.res.dto";
import { SportsBookingPlayerResDto } from "../dto/response/sports-booking-player.res.dto";
import { SportsBookingWithPlayersResDto } from "../dto/response/sports-booking-with-players.res.dto";
import { SportsBookingResDto } from "../dto/response/sports-booking.res.dto";
import { SportsFacilityClosureResDto } from "../dto/response/sports-facility-closure.res.dto";
import { SportsFacilityResDto } from "../dto/response/sports-facility.res.dto";
import { BookingStatus } from "../entity/enums/booking-status.enum";
import { PlayerRole } from "../entity/enums/player-role.enum";
import { SportsBooking } from "../entity/sports-booking.model";
import { SportsBookingPlayer } from "../entity/sports-booking-player.model";
import { SportsFacilityClosure } from "../entity/sports-facility-closure.model";
import { SportsFacility } from "../entity/sports-facility.model";
import { toIsoDateTime } from "../helpers/sports-date.helper";
import { BookingActor, SportsBookingEntityInput, SportsPlayerEntityInput } from "../types/sports.types";

export class SportsMapper {
  static toBookingActor(user: JwtPayload): BookingActor {
    return {
      id: user.sub,
      fullName: user.email.split("@")[0],
    };
  }

  static toFacilityResponse(row: SportsFacility): SportsFacilityResDto {
    return {
      id: row.id,
      campusId: row.campusId,
      name: row.name,
      sportType: row.sportType,
      venueType: row.venueType,
      location: row.location,
      description: row.description,
      rules: row.rules,
      openingTime: row.openingTime,
      closingTime: row.closingTime,
      slotDurationMinutes: row.slotDurationMinutes,
      maxPlayers: row.maxPlayers,
      isActive: row.isActive,
      createdAt: toIsoDateTime(row.createdAt),
      createdBy: row.createdBy,
      updatedAt: toIsoDateTime(row.updatedAt),
      updatedBy: row.updatedBy,
      deletedAt: toIsoDateTime(row.deletedAt),
      deletedBy: row.deletedBy,
    };
  }

  static toBookingResponse(row: SportsBooking): SportsBookingResDto {
    return {
      id: row.id,
      campusId: row.campusId,
      facilityId: row.facilityId,
      userId: row.userId,
      userName: row.userName,
      userUsn: row.userUsn,
      bookingDate: row.bookingDate,
      startTime: row.startTime,
      endTime: row.endTime,
      status: row.status,
      inviteCode: row.inviteCode,
      isOpenGame: row.isOpenGame,
      maxPlayers: row.maxPlayers,
      currentPlayersCount: row.currentPlayersCount,
      notes: row.notes,
      cancellationReason: row.cancellationReason,
      qrToken: row.qrToken,
      createdAt: toIsoDateTime(row.createdAt),
      createdBy: row.createdBy,
      updatedAt: toIsoDateTime(row.updatedAt),
      updatedBy: row.updatedBy,
      deletedAt: toIsoDateTime(row.deletedAt),
      deletedBy: row.deletedBy,
      facilityName: row.facilityName,
      sportType: row.sportType,
      venueType: row.venueType,
      location: row.location,
    };
  }

  static toPlayerResponse(row: SportsBookingPlayer): SportsBookingPlayerResDto {
    return {
      id: row.id,
      campusId: row.campusId,
      bookingId: row.bookingId,
      userId: row.userId,
      userName: row.userName,
      userUsn: row.userUsn,
      role: row.role,
      qrToken: row.qrToken,
      joinedAt: toIsoDateTime(row.joinedAt),
      createdAt: toIsoDateTime(row.createdAt),
      createdBy: row.createdBy,
      updatedAt: toIsoDateTime(row.updatedAt),
      updatedBy: row.updatedBy,
      deletedAt: toIsoDateTime(row.deletedAt),
      deletedBy: row.deletedBy,
    };
  }

  static toClosureResponse(row: SportsFacilityClosure): SportsFacilityClosureResDto {
    return {
      id: row.id,
      campusId: row.campusId,
      facilityId: row.facilityId,
      closureDate: row.closureDate,
      startTime: row.startTime,
      endTime: row.endTime,
      reason: row.reason,
      createdAt: toIsoDateTime(row.createdAt),
      createdBy: row.createdBy,
      updatedAt: toIsoDateTime(row.updatedAt),
      updatedBy: row.updatedBy,
      deletedAt: toIsoDateTime(row.deletedAt),
      deletedBy: row.deletedBy,
    };
  }

  static toBookingWithPlayersResponse(
    booking: SportsBooking,
    players: SportsBookingPlayer[],
  ): SportsBookingWithPlayersResDto {
    return {
      ...SportsMapper.toBookingResponse(booking),
      players: players.map(SportsMapper.toPlayerResponse),
    };
  }

  static toCreatedBookingResponse(
    booking: SportsBooking,
    facility: SportsFacility,
    players: SportsBookingPlayer[],
  ): SportsBookingWithPlayersResDto {
    return {
      ...SportsMapper.toBookingResponse(booking),
      facilityName: facility.name,
      sportType: facility.sportType,
      venueType: facility.venueType,
      location: facility.location,
      players: players.map(SportsMapper.toPlayerResponse),
    };
  }

  static toOpenGameResponse(booking: SportsBooking, facility: SportsFacility | undefined): SportsBookingResDto {
    return {
      ...SportsMapper.toBookingResponse(booking),
      facilityName: facility?.name || FALLBACK_FACILITY_NAME,
      sportType: facility?.sportType || FALLBACK_SPORT_TYPE,
      venueType: facility?.venueType || FALLBACK_VENUE_TYPE,
      location: facility?.location || FALLBACK_FACILITY_LOCATION,
    };
  }

  static toMyBookingResponse(
    booking: SportsBooking,
    facility: SportsFacility | undefined,
    myPlayerRecord: SportsBookingPlayer | undefined,
    players: SportsBookingPlayer[],
  ): MySportsBookingResDto {
    return {
      ...SportsMapper.toBookingResponse(booking),
      facilityName: facility?.name || FALLBACK_FACILITY_NAME,
      sportType: facility?.sportType || FALLBACK_SPORT_TYPE,
      venueType: facility?.venueType || FALLBACK_VENUE_TYPE,
      location: facility?.location || FALLBACK_FACILITY_LOCATION,
      myQrToken: myPlayerRecord?.qrToken || booking.qrToken,
      myRole: myPlayerRecord?.role || PlayerRole.PLAYER,
      players: players.map(SportsMapper.toPlayerResponse),
    };
  }

  static toBookingEntity(input: SportsBookingEntityInput): SportsBooking {
    const booking = new SportsBooking();
    booking.id = uuidv4();
    booking.campusId = input.campusId;
    booking.facilityId = input.facility.id;
    booking.userId = input.actor.id;
    booking.userName = input.actor.fullName || DEFAULT_HOST_NAME;
    booking.userUsn = input.actor.usn || null;
    booking.bookingDate = input.bookingDate;
    booking.startTime = input.startTime;
    booking.endTime = input.endTime;
    booking.status = BookingStatus.CONFIRMED;
    booking.inviteCode = input.inviteCode;
    booking.isOpenGame = input.isOpenGame ? 1 : 0;
    booking.maxPlayers = input.maxPlayers || input.facility.maxPlayers || DEFAULT_MAX_PLAYERS;
    booking.currentPlayersCount = 1;
    booking.notes = input.notes || null;
    booking.cancellationReason = null;
    booking.qrToken = input.qrToken;
    booking.createdBy = input.actor.id;
    booking.updatedBy = input.actor.id;
    return booking;
  }

  static toPlayerEntity(input: SportsPlayerEntityInput): SportsBookingPlayer {
    const player = new SportsBookingPlayer();
    player.id = uuidv4();
    player.campusId = input.campusId;
    player.bookingId = input.bookingId;
    player.userId = input.userId;
    player.userName = input.userName;
    player.userUsn = input.userUsn;
    player.role = input.role;
    player.qrToken = input.qrToken;
    player.joinedAt = new Date();
    player.createdBy = input.actorId;
    player.updatedBy = input.actorId;
    return player;
  }

  static toFacilityEntity(dto: CreateFacilityDto, campusId: string, actorId: string): SportsFacility {
    const facility = new SportsFacility();
    facility.id = uuidv4();
    facility.campusId = campusId;
    facility.name = dto.name;
    facility.sportType = dto.sportType;
    facility.venueType = dto.venueType;
    facility.location = dto.location;
    facility.description = dto.description || null;
    facility.rules = dto.rules || null;
    facility.openingTime = dto.openingTime || DEFAULT_OPENING_TIME;
    facility.closingTime = dto.closingTime || DEFAULT_CLOSING_TIME;
    facility.slotDurationMinutes = dto.slotDurationMinutes || DEFAULT_SLOT_DURATION_MINUTES;
    facility.maxPlayers = dto.maxPlayers || DEFAULT_MAX_PLAYERS;
    facility.isActive = 1;
    facility.createdBy = actorId;
    facility.updatedBy = actorId;
    return facility;
  }

  static toClosureEntity(
    campusId: string,
    facilityId: string,
    closureDate: string,
    startTime: string,
    endTime: string,
    reason: string,
    actorId: string,
  ): SportsFacilityClosure {
    const closure = new SportsFacilityClosure();
    closure.id = uuidv4();
    closure.campusId = campusId;
    closure.facilityId = facilityId;
    closure.closureDate = closureDate;
    closure.startTime = startTime;
    closure.endTime = endTime;
    closure.reason = reason;
    closure.createdBy = actorId;
    closure.updatedBy = actorId;
    return closure;
  }
}
