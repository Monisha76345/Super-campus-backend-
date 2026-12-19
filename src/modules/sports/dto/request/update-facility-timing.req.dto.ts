import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";
import { MAX_SLOT_DURATION_MINUTES, MIN_SLOT_DURATION_MINUTES } from "../../constants/sports.constants";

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
  @Min(MIN_SLOT_DURATION_MINUTES, { message: `slotDurationMinutes must be at least ${MIN_SLOT_DURATION_MINUTES}` })
  @Max(MAX_SLOT_DURATION_MINUTES, { message: `slotDurationMinutes must be at most ${MAX_SLOT_DURATION_MINUTES}` })
  slotDurationMinutes?: number;
}
