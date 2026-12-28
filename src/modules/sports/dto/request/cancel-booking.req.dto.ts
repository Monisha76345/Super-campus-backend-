import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength } from "class-validator";
import { CANCELLATION_REASON_MAX_LENGTH } from "../../constants/sports.constants";

export class CancelBookingDto {
  @ApiPropertyOptional({ example: "Class schedule clash" })
  @IsOptional()
  @IsString({ message: "reason must be text" })
  @MaxLength(CANCELLATION_REASON_MAX_LENGTH, { message: `reason must be at most ${CANCELLATION_REASON_MAX_LENGTH} characters` })
  reason?: string;
}
