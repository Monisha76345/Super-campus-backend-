import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class SportsFacilityClosureResDto {
  @ApiProperty({ example: "3fa85f64-5717-4562-b3fc-2c963f66afa6" })
  id: string;

  @ApiProperty({ example: "nmit" })
  campusId: string;

  @ApiProperty({ example: "fac-badminton-1" })
  facilityId: string;

  @ApiProperty({ example: "2026-10-28" })
  closureDate: string;

  @ApiProperty({ example: "00:00:00" })
  startTime: string;

  @ApiProperty({ example: "23:59:59" })
  endTime: string;

  @ApiProperty({ example: "Rain / Maintenance / Tournament" })
  reason: string;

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
