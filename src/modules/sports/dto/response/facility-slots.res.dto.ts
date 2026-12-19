import { ApiProperty } from "@nestjs/swagger";
import { SlotAvailabilityResDto } from "./slot-availability.res.dto";
import { SportsFacilityResDto } from "./sports-facility.res.dto";

export class FacilitySlotsResDto {
  @ApiProperty({ type: SportsFacilityResDto })
  facility: SportsFacilityResDto;

  @ApiProperty({ example: "2026-10-24" })
  date: string;

  @ApiProperty({ type: [SlotAvailabilityResDto] })
  slots: SlotAvailabilityResDto[];
}
