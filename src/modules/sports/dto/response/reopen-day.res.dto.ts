import { ApiProperty } from "@nestjs/swagger";

export class ReopenDayResDto {
  @ApiProperty({ example: "Bookings resumed successfully for 2026-10-28." })
  message: string;

  @ApiProperty({ example: 1 })
  reopenedCount: number;
}
