import { ApiProperty } from "@nestjs/swagger";
import { SportsBookingPlayerResDto } from "./sports-booking-player.res.dto";
import { SportsBookingResDto } from "./sports-booking.res.dto";

export class SportsBookingWithPlayersResDto extends SportsBookingResDto {
  @ApiProperty({ type: [SportsBookingPlayerResDto] })
  players: SportsBookingPlayerResDto[];
}
