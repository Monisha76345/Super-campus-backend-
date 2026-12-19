import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BookingStatus } from "../../entity/enums/booking-status.enum";

export class SportsBookingResDto {
  @ApiProperty({ example: "3fa85f64-5717-4562-b3fc-2c963f66afa6" })
  id: string;

  @ApiProperty({ example: "nmit" })
  campusId: string;

  @ApiProperty({ example: "fac-badminton-1" })
  facilityId: string;

  @ApiProperty({ example: "3fa85f64-5717-4562-b3fc-2c963f66afa6" })
  userId: string;

  @ApiProperty({ example: "aarav" })
  userName: string;

  @ApiPropertyOptional({ nullable: true, example: "1NT22CS089" })
  userUsn: string | null;

  @ApiProperty({ example: "2026-10-24" })
  bookingDate: string;

  @ApiProperty({ example: "18:00:00" })
  startTime: string;

  @ApiProperty({ example: "19:00:00" })
  endTime: string;

  @ApiProperty({ enum: BookingStatus })
  status: BookingStatus;

  @ApiProperty({ example: "BADM-4921" })
  inviteCode: string;

  @ApiProperty({ example: 0 })
  isOpenGame: number;

  @ApiProperty({ example: 4 })
  maxPlayers: number;

  @ApiProperty({ example: 1 })
  currentPlayersCount: number;

  @ApiPropertyOptional({ nullable: true })
  notes: string | null;

  @ApiPropertyOptional({ nullable: true })
  cancellationReason: string | null;

  @ApiProperty({ example: "sp_pass_0f1e2d3c4b5a69788796a5b4c3d2e1f0" })
  qrToken: string;

  @ApiProperty({ example: "2026-10-17T09:24:00.000Z" })
  createdAt: string;

  @ApiPropertyOptional({ nullable: true })
  createdBy: string | null;

  @ApiProperty({ example: "2026-10-17T09:24:00.000Z" })
  updatedAt: string;

  @ApiPropertyOptional({ nullable: true })
  updatedBy: string | null;

  @ApiPropertyOptional({ nullable: true })
  deletedAt: string | null;

  @ApiPropertyOptional({ nullable: true })
  deletedBy: string | null;

  @ApiPropertyOptional({ example: "Badminton Court 3" })
  facilityName?: string;

  @ApiPropertyOptional({ example: "BADMINTON" })
  sportType?: string;

  @ApiPropertyOptional({ example: "INDOOR" })
  venueType?: string;

  @ApiPropertyOptional({ example: "Indoor Sports Complex · Floor 1" })
  location?: string;
}
