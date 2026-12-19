import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, Matches } from "class-validator";
import { ISO_DATE_PATTERN } from "../../constants/sports.constants";

export class ReopenDayDto {
  @ApiProperty({ example: "fac-badminton-1", description: "Facility ID or 'ALL' to reopen all" })
  @IsNotEmpty({ message: "facilityId is required" })
  @IsString({ message: "facilityId must be text" })
  facilityId: string;

  @ApiProperty({ example: "2026-10-28", description: "Date to reopen (YYYY-MM-DD)" })
  @IsNotEmpty({ message: "closureDate is required" })
  @IsString({ message: "closureDate must be text" })
  @Matches(ISO_DATE_PATTERN, { message: "closureDate must be in YYYY-MM-DD format" })
  closureDate: string;
}
