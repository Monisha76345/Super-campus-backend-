import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { SportType } from "../entity/enums/sport-type.enum";
import { VenueType } from "../entity/enums/venue-type.enum";

export class QueryFacilitiesDto {
  @ApiPropertyOptional({ enum: SportType })
  @IsOptional()
  @IsString({ message: "sportType must be text" })
  sportType?: string;

  @ApiPropertyOptional({ enum: VenueType })
  @IsOptional()
  @IsString({ message: "venueType must be text" })
  venueType?: string;

  @ApiPropertyOptional({ description: "Search by court or venue name" })
  @IsOptional()
  @IsString({ message: "search must be text" })
  search?: string;
}

export class QuerySlotsDto {
  @ApiProperty({ example: "2026-10-24", description: "Date in YYYY-MM-DD" })
  @IsNotEmpty({ message: "date is required" })
  @IsString({ message: "date must be text" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "date must be in YYYY-MM-DD format" })
  date: string;
}

export class TeammateInputDto {
  @ApiProperty({ example: "usr-123" })
  @IsNotEmpty({ message: "userId is required" })
  @IsString({ message: "userId must be text" })
  userId: string;

  @ApiProperty({ example: "Aarav Patel" })
  @IsNotEmpty({ message: "userName is required" })
  @IsString({ message: "userName must be text" })
  userName: string;

  @ApiPropertyOptional({ example: "1NT22CS089" })
  @IsOptional()
  @IsString({ message: "userUsn must be text" })
  userUsn?: string;
}

export class CreateBookingDto {
  @ApiProperty({ example: "fac-badminton-1" })
  @IsNotEmpty({ message: "facilityId is required" })
  @IsString({ message: "facilityId must be text" })
  facilityId: string;

  @ApiProperty({ example: "2026-10-24" })
  @IsNotEmpty({ message: "bookingDate is required" })
  @IsString({ message: "bookingDate must be text" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "bookingDate must be in YYYY-MM-DD format" })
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
  @Min(2, { message: "maxPlayers must be at least 2" })
  @Max(22, { message: "maxPlayers cannot exceed 22" })
  maxPlayers?: number;

  @ApiPropertyOptional({ example: "Need 2 more for doubles" })
  @IsOptional()
  @IsString({ message: "notes must be text" })
  @MaxLength(500, { message: "notes cannot exceed 500 characters" })
  notes?: string;

  @ApiPropertyOptional({ type: [TeammateInputDto], description: "Selected teammates to add during booking" })
  @IsOptional()
  teammates?: TeammateInputDto[];
}

export class JoinWithCodeDto {
  @ApiProperty({ example: "BADM-4821", description: "6 to 12 alphanumeric code" })
  @IsNotEmpty({ message: "inviteCode is required" })
  @IsString({ message: "inviteCode must be text" })
  inviteCode: string;
}

export class AddTeammateDto {
  @ApiProperty({ example: "usr-1234" })
  @IsNotEmpty({ message: "userId is required" })
  @IsString({ message: "userId must be text" })
  userId: string;

  @ApiProperty({ example: "Aarav Patel" })
  @IsNotEmpty({ message: "userName is required" })
  @IsString({ message: "userName must be text" })
  userName: string;

  @ApiPropertyOptional({ example: "1NT22CS089" })
  @IsOptional()
  @IsString({ message: "userUsn must be text" })
  userUsn?: string;
}

export class CancelBookingDto {
  @ApiPropertyOptional({ example: "Class schedule clash" })
  @IsOptional()
  @IsString({ message: "reason must be text" })
  @MaxLength(255, { message: "reason cannot exceed 255 characters" })
  reason?: string;
}

export class CreateFacilityDto {
  @ApiProperty({ example: "Badminton Court 3" })
  @IsNotEmpty({ message: "name is required" })
  @IsString({ message: "name must be text" })
  name: string;

  @ApiProperty({ enum: SportType, default: SportType.BADMINTON })
  @IsNotEmpty({ message: "sportType is required" })
  @IsEnum(SportType, { message: "sportType must be a valid sport type" })
  sportType: SportType;

  @ApiProperty({ enum: VenueType, default: VenueType.INDOOR })
  @IsNotEmpty({ message: "venueType is required" })
  @IsEnum(VenueType, { message: "venueType must be a valid venue type" })
  venueType: VenueType;

  @ApiProperty({ example: "Indoor Sports Complex · Floor 1" })
  @IsNotEmpty({ message: "location is required" })
  @IsString({ message: "location must be text" })
  location: string;

  @ApiPropertyOptional({ example: "Championship maple wood court" })
  @IsOptional()
  @IsString({ message: "description must be text" })
  description?: string;

  @ApiPropertyOptional({ example: "Non-marking shoes only" })
  @IsOptional()
  @IsString({ message: "rules must be text" })
  rules?: string;

  @ApiPropertyOptional({ example: "06:00:00" })
  @IsOptional()
  @IsString({ message: "openingTime must be text" })
  openingTime?: string;

  @ApiPropertyOptional({ example: "22:00:00" })
  @IsOptional()
  @IsString({ message: "closingTime must be text" })
  closingTime?: string;

  @ApiPropertyOptional({ example: 60 })
  @IsOptional()
  @IsInt({ message: "slotDurationMinutes must be a whole number" })
  slotDurationMinutes?: number;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @IsInt({ message: "maxPlayers must be a whole number" })
  maxPlayers?: number;
}

export class CallOffDayDto {
  @ApiProperty({ example: "fac-badminton-1", description: "Facility ID or 'ALL' for campus-wide call off" })
  @IsNotEmpty({ message: "facilityId is required" })
  @IsString({ message: "facilityId must be text" })
  facilityId: string;

  @ApiProperty({ example: "2026-10-28", description: "Date to call off (YYYY-MM-DD)" })
  @IsNotEmpty({ message: "closureDate is required" })
  @IsString({ message: "closureDate must be text" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "closureDate must be in YYYY-MM-DD format" })
  closureDate: string;

  @ApiPropertyOptional({ example: "06:00:00" })
  @IsOptional()
  @IsString({ message: "startTime must be text" })
  startTime?: string;

  @ApiPropertyOptional({ example: "23:59:59" })
  @IsOptional()
  @IsString({ message: "endTime must be text" })
  endTime?: string;

  @ApiProperty({ example: "Rain / Maintenance / Tournament" })
  @IsNotEmpty({ message: "reason is required" })
  @IsString({ message: "reason must be text" })
  reason: string;
}

export class ReopenDayDto {
  @ApiProperty({ example: "fac-badminton-1", description: "Facility ID or 'ALL' to reopen all" })
  @IsNotEmpty({ message: "facilityId is required" })
  @IsString({ message: "facilityId must be text" })
  facilityId: string;

  @ApiProperty({ example: "2026-10-28", description: "Date to reopen (YYYY-MM-DD)" })
  @IsNotEmpty({ message: "closureDate is required" })
  @IsString({ message: "closureDate must be text" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "closureDate must be in YYYY-MM-DD format" })
  closureDate: string;
}

export class UpdateFacilityTimingDto {
  @ApiPropertyOptional({ example: "05:00:00", description: "Updated opening time" })
  @IsOptional()
  @IsString({ message: "openingTime must be text" })
  openingTime?: string;

  @ApiPropertyOptional({ example: "23:00:00", description: "Updated closing time (e.g. adding extra late slot)" })
  @IsOptional()
  @IsString({ message: "closingTime must be text" })
  closingTime?: string;

  @ApiPropertyOptional({ example: 60, description: "Slot duration in minutes" })
  @IsOptional()
  @IsInt({ message: "slotDurationMinutes must be a whole number" })
  @Min(15, { message: "slotDurationMinutes must be at least 15" })
  @Max(240, { message: "slotDurationMinutes cannot exceed 240" })
  slotDurationMinutes?: number;
}

export class QueryClosuresDto {
  @ApiPropertyOptional({ example: "fac-badminton-1" })
  @IsOptional()
  @IsString({ message: "facilityId must be text" })
  facilityId?: string;

  @ApiPropertyOptional({ example: "2026-10-28" })
  @IsOptional()
  @IsString({ message: "closureDate must be text" })
  closureDate?: string;
}