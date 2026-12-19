import { ApiProperty } from "@nestjs/swagger";

export class CallOffDayResDto {
  @ApiProperty({ example: "Bookings for 2026-10-28 called off successfully (1 court(s))." })
  message: string;

  @ApiProperty({ example: 1 })
  closuresCount: number;
}
