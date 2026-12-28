import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString, Matches } from "class-validator";
import { ISO_DATE_PATTERN } from "../../constants/sports.constants";

export class CallOffDayDto {
  @ApiProperty({ example: "fac-badminton-1", description: "Facility ID or 'ALL' for campus-wide call off" })
  @IsNotEmpty({ message: "facilityId is required" })
  @IsString({ message: "facilityId must be text" })
  facilityId: string;

  @ApiProperty({ example: "2026-10-28", description: "Date to call off (YYYY-MM-DD)" })
  @IsNotEmpty({ message: "closureDate is required" })
  @IsString({ message: "closureDate must be text" })
  @Matches(ISO_DATE_PATTERN, { message: "closureDate must be in YYYY-MM-DD format" })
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
