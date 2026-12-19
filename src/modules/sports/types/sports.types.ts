import { PlayerRole } from "../entity/enums/player-role.enum";
import { SportsBooking } from "../entity/sports-booking.model";
import { SportsBookingPlayer } from "../entity/sports-booking-player.model";
import { SportsFacilityClosure } from "../entity/sports-facility-closure.model";
import { SportsFacility } from "../entity/sports-facility.model";

/** Writes available to a service while a sports transaction is open. */
export interface SportsTransactionScope {
  saveBooking(booking: SportsBooking): Promise<SportsBooking>;
  savePlayer(player: SportsBookingPlayer): Promise<SportsBookingPlayer>;
  savePlayers(players: SportsBookingPlayer[]): Promise<SportsBookingPlayer[]>;
  findPlayersByBookingId(bookingId: string): Promise<SportsBookingPlayer[]>;
  saveClosures(closures: SportsFacilityClosure[]): Promise<SportsFacilityClosure[]>;
  softDeleteClosuresForFacilityDate(facilityId: string, closureDate: string, actorId: string | null): Promise<number>;
}

export interface BookingActor {
  id: string;
  fullName?: string;
  usn?: string;
}

export interface FacilityFilters {
  sportType?: string;
  venueType?: string;
  search?: string;
}

export interface ClosureFilters {
  facilityId?: string;
  closureDate?: string;
}

export interface SportsPlayerEntityInput {
  campusId: string;
  bookingId: string;
  userId: string;
  userName: string;
  userUsn: string | null;
  role: PlayerRole;
  qrToken: string;
  actorId: string;
}

export interface SportsBookingEntityInput {
  campusId: string;
  facility: SportsFacility;
  actor: BookingActor;
  bookingDate: string;
  startTime: string;
  endTime: string;
  inviteCode: string;
  qrToken: string;
  isOpenGame?: boolean;
  maxPlayers?: number;
  notes?: string;
}

export type IsoDateTime<T> = T extends Date ? string : T;
