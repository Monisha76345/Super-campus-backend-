import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from "class-validator";
import {
  BOOKING_NOTES_MAX_LENGTH,
  ISO_DATE_PATTERN,
  MAX_BOOKING_PLAYERS,
  MIN_BOOKING_PLAYERS,
} from "../../constants/sports.constants";
import { TeammateInputDto } from "./teammate-input.req.dto";

export class CreateBookingDto {
  @ApiProperty({ example: "fac-badminton-1" })
  @IsNotEmpty({ message: "facilityId is required" })
  @IsString({ message: "facilityId must be text" })
  facilityId: string;

  @ApiProperty({ example: "2026-10-24" })
  @IsNotEmpty({ message: "bookingDate is required" })
  @IsString({ message: "bookingDate must be text" })
  @Matches(ISO_DATE_PATTERN, { message: "bookingDate must be in YYYY-MM-DD format" })
  bookingDate: string;

  @ApiProperty({ example: "18:00:00", description: "Start time HH:MM or HH:MM:SS" })
  @IsNotEmpty({ message: "startTime is required" })
  @IsString({ message: "startTime must be text" })
  startTime: string;

  @ApiPropertyOptional({ example: "19:00:00" })
  @IsOptional()
  @IsString({ message: "endTime must be text" })
  endTime?: string;

  @ApiPropertyOptional({ example: false, description: "Whether to list in Open Games" })
  @IsOptional()
  isOpenGame?: boolean;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @IsInt({ message: "maxPlayers must be a whole number" })
  @Min(MIN_BOOKING_PLAYERS, { message: `maxPlayers must be at least ${MIN_BOOKING_PLAYERS}` })
  @Max(MAX_BOOKING_PLAYERS, { message: `maxPlayers must be at most ${MAX_BOOKING_PLAYERS}` })
  maxPlayers?: number;

  @ApiPropertyOptional({ example: "Need 2 more for doubles" })
  @IsOptional()
  @IsString({ message: "notes must be text" })
  @MaxLength(BOOKING_NOTES_MAX_LENGTH, { message: `notes must be at most ${BOOKING_NOTES_MAX_LENGTH} characters` })
  notes?: string;

  @ApiPropertyOptional({ type: [TeammateInputDto], description: "Selected teammates to add during booking" })
  @IsOptional()
  teammates?: TeammateInputDto[];
}
