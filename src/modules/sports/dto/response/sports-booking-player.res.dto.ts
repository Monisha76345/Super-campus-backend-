import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { PlayerRole } from "../../entity/enums/player-role.enum";

export class SportsBookingPlayerResDto {
  @ApiProperty({ example: "3fa85f64-5717-4562-b3fc-2c963f66afa6" })
  id: string;

  @ApiProperty({ example: "nmit" })
  campusId: string;

  @ApiProperty({ example: "3fa85f64-5717-4562-b3fc-2c963f66afa6" })
  bookingId: string;

  @ApiProperty({ example: "3fa85f64-5717-4562-b3fc-2c963f66afa6" })
  userId: string;

  @ApiProperty({ example: "Aarav Patel" })
  userName: string;

  @ApiPropertyOptional({ nullable: true, example: "1NT22CS089" })
  userUsn: string | null;

  @ApiProperty({ enum: PlayerRole })
  role: PlayerRole;

  @ApiProperty({ example: "sp_pass_0f1e2d3c4b5a69788796a5b4c3d2e1f0" })
  qrToken: string;

  @ApiProperty({ example: "2026-10-17T09:24:00.000Z" })
  joinedAt: string;

  @ApiProperty({ example: "2026-10-17T09:24:00.000Z" })
  createdAt: string;

  @ApiPropertyOptional({ nullable: true })
  createdBy: string | null;

  @ApiProperty({ example: "2026-10-17T09:24:00.000Z" })
  updatedAt: string;

  @ApiPropertyOptional({ nullable: true })
  updatedBy: string | null;

  @ApiPropertyOptional({ nullable: true })
  deletedAt: string | null;

  @ApiPropertyOptional({ nullable: true })
  deletedBy: string | null;
}
