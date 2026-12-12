import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class PostQueryDto {
  @ApiPropertyOptional({ description: "Filter tab: campus, following, clubs" })
  @IsString({ message: "tab must be text" })
  @IsOptional()
  tab?: string;

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt({ message: "page must be an integer" })
  @Min(1, { message: "page must be at least 1" })
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @Type(() => Number)
  @IsInt({ message: "limit must be an integer" })
  @Min(1, { message: "limit must be at least 1" })
  @Max(50, { message: "limit must be at most 50" })
  @IsOptional()
  limit?: number = 20;
}