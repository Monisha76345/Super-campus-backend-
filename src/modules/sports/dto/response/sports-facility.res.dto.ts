import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { SportType } from "../../entity/enums/sport-type.enum";
import { VenueType } from "../../entity/enums/venue-type.enum";

export class SportsFacilityResDto {
  @ApiProperty({ example: "fac-badminton-1" })
  id: string;

  @ApiProperty({ example: "nmit" })
  campusId: string;

  @ApiProperty({ example: "Badminton Court 3" })
  name: string;

  @ApiProperty({ enum: SportType })
  sportType: SportType;

  @ApiProperty({ enum: VenueType })
  venueType: VenueType;

  @ApiProperty({ example: "Indoor Sports Complex · Floor 1" })
  location: string;

  @ApiPropertyOptional({ nullable: true })
  description: string | null;

  @ApiPropertyOptional({ nullable: true })
  rules: string | null;

  @ApiProperty({ example: "06:00:00" })
  openingTime: string;

  @ApiProperty({ example: "22:00:00" })
  closingTime: string;

  @ApiProperty({ example: 60 })
  slotDurationMinutes: number;

  @ApiProperty({ example: 4 })
  maxPlayers: number;

  @ApiProperty({ example: 1 })
  isActive: number;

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
}
