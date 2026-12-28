import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { SportType } from "../../entity/enums/sport-type.enum";
import { VenueType } from "../../entity/enums/venue-type.enum";

export class CreateFacilityDto {
  @ApiProperty({ example: "Badminton Court 3" })
  @IsNotEmpty({ message: "name is required" })
  @IsString({ message: "name must be text" })
  name: string;

  @ApiProperty({ enum: SportType, default: SportType.BADMINTON })
  @IsNotEmpty({ message: "sportType is required" })
  @IsEnum(SportType, { message: `sportType must be one of ${Object.values(SportType).join(", ")}` })
  sportType: SportType;

  @ApiProperty({ enum: VenueType, default: VenueType.INDOOR })
  @IsNotEmpty({ message: "venueType is required" })
  @IsEnum(VenueType, { message: "venueType must be INDOOR or OUTDOOR" })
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
