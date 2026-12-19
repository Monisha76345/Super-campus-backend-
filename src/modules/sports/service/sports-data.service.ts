import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DbClientService } from "src/core/database/db-client.service";
import { SportsBooking } from "../entity/sports-booking.model";
import { SportsBookingPlayer } from "../entity/sports-booking-player.model";
import { SportsFacilityClosure } from "../entity/sports-facility-closure.model";
import { SportsFacility } from "../entity/sports-facility.model";
import { SportsRepository } from "../repository/sports.repository";
import { FacilityFilters } from "../types/sports.types";

@Injectable()
export class SportsDataService {
  private readonly logger = new Logger(SportsDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<SportsRepository> {
    try {
      this.logger.debug(`Opening sports repository on ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new SportsRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.repo namespace=${namespace}`, "Could not connect to the campus database");
    }
  }

  // Facilities
  async findFacilities(namespace: string, options?: FacilityFilters): Promise<SportsFacility[]> {
    try {
      this.logger.debug(`Finding sports facilities on ${namespace}: ${JSON.stringify(options ?? {})}`);
      return await (await this.repo(namespace)).findFacilities(options);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.findFacilities namespace=${namespace}`, "Could not load the sports facilities");
    }
  }

  async findFacilityById(namespace: string, id: string): Promise<SportsFacility | null> {
    try {
      this.logger.debug(`Finding sports facility ${id} on ${namespace}`);
      return await (await this.repo(namespace)).findFacilityById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.findFacilityById facilityId=${id} namespace=${namespace}`, "Could not load the sports facility");
    }
  }

  async saveFacility(namespace: string, facility: SportsFacility): Promise<SportsFacility> {
    try {
      this.logger.debug(`Saving sports facility ${facility.id} on ${namespace}`);
      return await (await this.repo(namespace)).saveFacility(facility);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.saveFacility facilityId=${facility.id} namespace=${namespace}`,
        "Could not save the sports facility",
      );
    }
  }

  // Bookings
  async findBookingById(namespace: string, id: string): Promise<SportsBooking | null> {
    try {
      this.logger.debug(`Finding sports booking ${id} on ${namespace}`);
      return await (await this.repo(namespace)).findBookingById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.findBookingById bookingId=${id} namespace=${namespace}`, "Could not load the booking");
    }
  }

  async findBookingByInviteCode(namespace: string, inviteCode: string): Promise<SportsBooking | null> {
    try {
      this.logger.debug(`Finding sports booking by invite code ${inviteCode} on ${namespace}`);
      return await (await this.repo(namespace)).findBookingByInviteCode(inviteCode);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.findBookingByInviteCode inviteCode=${inviteCode} namespace=${namespace}`,
        "Could not load the game",
      );
    }
  }

  async findActiveBookingsForFacilityDate(
    namespace: string,
    facilityId: string,
    bookingDate: string,
  ): Promise<SportsBooking[]> {
    try {
      this.logger.debug(`Finding active bookings of facility ${facilityId} on ${bookingDate} (${namespace})`);
      return await (await this.repo(namespace)).findActiveBookingsForFacilityDate(facilityId, bookingDate);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.findActiveBookingsForFacilityDate facilityId=${facilityId} bookingDate=${bookingDate} namespace=${namespace}`,
        "Could not load the court bookings",
      );
    }
  }

  async checkSlotConflict(
    namespace: string,
    facilityId: string,
    bookingDate: string,
    startTime: string,
  ): Promise<SportsBooking | null> {
    try {
      this.logger.debug(`Checking slot conflict for facility ${facilityId} on ${bookingDate} ${startTime} (${namespace})`);
      return await (await this.repo(namespace)).checkSlotConflict(facilityId, bookingDate, startTime);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.checkSlotConflict facilityId=${facilityId} bookingDate=${bookingDate} namespace=${namespace}`,
        "Could not check the court availability",
      );
    }
  }

  async findUserActiveBookingsCount(namespace: string, userId: string, bookingDate: string): Promise<number> {
    try {
      this.logger.debug(`Counting active bookings of user ${userId} from ${bookingDate} (${namespace})`);
      return await (await this.repo(namespace)).findUserActiveBookingsCount(userId, bookingDate);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.findUserActiveBookingsCount userId=${userId} namespace=${namespace}`,
        "Could not load your active bookings",
      );
    }
  }

  async findBookingsByIds(namespace: string, ids: string[]): Promise<SportsBooking[]> {
    try {
      this.logger.debug(`Finding ${ids.length} sports bookings on ${namespace}`);
      return await (await this.repo(namespace)).findBookingsByIds(ids);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.findBookingsByIds count=${ids.length} namespace=${namespace}`, "Could not load the bookings");
    }
  }

  async findOpenGames(namespace: string, bookingDate?: string): Promise<SportsBooking[]> {
    try {
      this.logger.debug(`Finding open games from ${bookingDate ?? "any date"} on ${namespace}`);
      return await (await this.repo(namespace)).findOpenGames(bookingDate);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.findOpenGames namespace=${namespace}`, "Could not load the open games");
    }
  }

  async saveBooking(namespace: string, booking: SportsBooking): Promise<SportsBooking> {
    try {
      this.logger.debug(`Saving sports booking ${booking.id} on ${namespace}`);
      return await (await this.repo(namespace)).saveBooking(booking);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.saveBooking bookingId=${booking.id} namespace=${namespace}`, "Could not save the booking");
    }
  }

  // Players
  async findPlayersByBookingId(namespace: string, bookingId: string): Promise<SportsBookingPlayer[]> {
    try {
      this.logger.debug(`Finding players of booking ${bookingId} on ${namespace}`);
      return await (await this.repo(namespace)).findPlayersByBookingId(bookingId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.findPlayersByBookingId bookingId=${bookingId} namespace=${namespace}`,
        "Could not load the booking players",
      );
    }
  }

  async findPlayersByBookingIds(namespace: string, bookingIds: string[]): Promise<SportsBookingPlayer[]> {
    try {
      this.logger.debug(`Finding players of ${bookingIds.length} bookings on ${namespace}`);
      return await (await this.repo(namespace)).findPlayersByBookingIds(bookingIds);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.findPlayersByBookingIds count=${bookingIds.length} namespace=${namespace}`,
        "Could not load the booking players",
      );
    }
  }

  async findPlayer(namespace: string, bookingId: string, userId: string): Promise<SportsBookingPlayer | null> {
    try {
      this.logger.debug(`Finding player ${userId} in booking ${bookingId} on ${namespace}`);
      return await (await this.repo(namespace)).findPlayer(bookingId, userId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.findPlayer bookingId=${bookingId} userId=${userId} namespace=${namespace}`,
        "Could not load the booking player",
      );
    }
  }

  async findUserPlayerRecords(namespace: string, userId: string): Promise<SportsBookingPlayer[]> {
    try {
      this.logger.debug(`Finding player records of user ${userId} on ${namespace}`);
      return await (await this.repo(namespace)).findUserPlayerRecords(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.findUserPlayerRecords userId=${userId} namespace=${namespace}`, "Could not load your bookings");
    }
  }

  async savePlayer(namespace: string, player: SportsBookingPlayer): Promise<SportsBookingPlayer> {
    try {
      this.logger.debug(`Saving player ${player.userId} for booking ${player.bookingId} on ${namespace}`);
      return await (await this.repo(namespace)).savePlayer(player);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.savePlayer bookingId=${player.bookingId} userId=${player.userId} namespace=${namespace}`,
        "Could not save the booking player",
      );
    }
  }

  async savePlayers(namespace: string, players: SportsBookingPlayer[]): Promise<SportsBookingPlayer[]> {
    try {
      this.logger.debug(`Saving ${players.length} booking players on ${namespace}`);
      return await (await this.repo(namespace)).savePlayers(players);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.savePlayers count=${players.length} namespace=${namespace}`, "Could not save the booking players");
    }
  }

  // Closures
  async findClosuresForFacilityDate(
    namespace: string,
    facilityId: string,
    closureDate: string,
  ): Promise<SportsFacilityClosure[]> {
    try {
      this.logger.debug(`Finding closures of facility ${facilityId} on ${closureDate} (${namespace})`);
      return await (await this.repo(namespace)).findClosuresForFacilityDate(facilityId, closureDate);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.findClosuresForFacilityDate facilityId=${facilityId} closureDate=${closureDate} namespace=${namespace}`,
        "Could not load the court closures",
      );
    }
  }

  async saveClosures(namespace: string, closures: SportsFacilityClosure[]): Promise<SportsFacilityClosure[]> {
    try {
      this.logger.debug(`Saving ${closures.length} facility closures on ${namespace}`);
      return await (await this.repo(namespace)).saveClosures(closures);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.saveClosures count=${closures.length} namespace=${namespace}`, "Could not save the court closures");
    }
  }

  async findClosures(namespace: string, facilityId?: string, closureDate?: string): Promise<SportsFacilityClosure[]> {
    try {
      this.logger.debug(`Finding closures (facility=${facilityId ?? "any"}, date=${closureDate ?? "any"}) on ${namespace}`);
      return await (await this.repo(namespace)).findClosures(facilityId, closureDate);
    } catch (error) {
      rethrowServiceError(error, this.logger, `SportsDataService.findClosures namespace=${namespace}`, "Could not load the court closures");
    }
  }

  async deleteClosuresForFacilityDate(namespace: string, facilityId: string, closureDate: string): Promise<number> {
    try {
      this.logger.debug(`Deleting closures of facility ${facilityId} on ${closureDate} (${namespace})`);
      return await (await this.repo(namespace)).deleteClosuresForFacilityDate(facilityId, closureDate);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SportsDataService.deleteClosuresForFacilityDate facilityId=${facilityId} closureDate=${closureDate} namespace=${namespace}`,
        "Could not reopen the court bookings",
      );
    }
  }
}
