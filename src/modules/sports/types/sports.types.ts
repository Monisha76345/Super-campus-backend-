import { PlayerRole } from "../entity/enums/player-role.enum";
import { SportsFacility } from "../entity/sports-facility.model";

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
