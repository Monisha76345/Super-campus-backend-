import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";
import { SportType } from "../../entity/enums/sport-type.enum";
import { VenueType } from "../../entity/enums/venue-type.enum";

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
