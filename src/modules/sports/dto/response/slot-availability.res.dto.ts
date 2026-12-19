import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { SlotStatus } from "../../entity/enums/slot-status.enum";

export class SlotAvailabilityResDto {
  @ApiProperty({ example: "06:00:00" })
  startTime: string;

  @ApiProperty({ example: "07:00:00" })
  endTime: string;

  @ApiProperty({ enum: SlotStatus })
  status: SlotStatus;

  @ApiPropertyOptional()
  blockedReason?: string;

  @ApiPropertyOptional()
  bookingId?: string;

  @ApiPropertyOptional()
  isOpenGame?: boolean;

  @ApiPropertyOptional()
  currentPlayers?: number;

  @ApiPropertyOptional()
  maxPlayers?: number;
}
