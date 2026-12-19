import { ApiProperty } from "@nestjs/swagger";
import { PlayerRole } from "../../entity/enums/player-role.enum";
import { SportsBookingWithPlayersResDto } from "./sports-booking-with-players.res.dto";

export class MySportsBookingResDto extends SportsBookingWithPlayersResDto {
  @ApiProperty({ example: "Badminton Court 3" })
  facilityName: string;

  @ApiProperty({ example: "BADMINTON" })
  sportType: string;

  @ApiProperty({ example: "INDOOR" })
  venueType: string;

  @ApiProperty({ example: "Indoor Sports Complex · Floor 1" })
  location: string;

  @ApiProperty({ description: "The caller's own QR entry pass for this booking" })
  myQrToken: string;

  @ApiProperty({ enum: PlayerRole })
  myRole: PlayerRole;
}
