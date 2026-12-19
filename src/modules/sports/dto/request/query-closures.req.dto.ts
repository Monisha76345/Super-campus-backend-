import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";

export class QueryClosuresDto {
  @ApiPropertyOptional({ example: "fac-badminton-1" })
  @IsOptional()
  @IsString({ message: "facilityId must be text" })
  facilityId?: string;

  @ApiPropertyOptional({ example: "2026-10-28" })
  @IsOptional()
  @IsString({ message: "closureDate must be text" })
  closureDate?: string;
}
