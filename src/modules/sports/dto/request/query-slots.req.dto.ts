import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, Matches } from "class-validator";
import { ISO_DATE_PATTERN } from "../../constants/sports.constants";

export class QuerySlotsDto {
  @ApiProperty({ example: "2026-10-24", description: "Date in YYYY-MM-DD" })
  @IsNotEmpty({ message: "date is required" })
  @IsString({ message: "date must be text" })
  @Matches(ISO_DATE_PATTERN, { message: "date must be in YYYY-MM-DD format" })
  date: string;
}
