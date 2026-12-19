import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";
import { FEED_DEFAULT_LIMIT, FEED_DEFAULT_PAGE, FEED_MAX_LIMIT } from "../../constants/community.constants";

export class PostQueryDto {
  @ApiPropertyOptional({ description: "Filter tab: campus, following, clubs" })
  @IsString({ message: "tab must be text" })
  @IsOptional()
  tab?: string;

  @ApiPropertyOptional({ default: FEED_DEFAULT_PAGE })
  @Type(() => Number)
  @IsInt({ message: "page must be a whole number" })
  @Min(1, { message: "page must be at least 1" })
  @IsOptional()
  page?: number = FEED_DEFAULT_PAGE;

  @ApiPropertyOptional({ default: FEED_DEFAULT_LIMIT })
  @Type(() => Number)
  @IsInt({ message: "limit must be a whole number" })
  @Min(1, { message: "limit must be at least 1" })
  @Max(FEED_MAX_LIMIT, { message: `limit must be at most ${FEED_MAX_LIMIT}` })
  @IsOptional()
  limit?: number = FEED_DEFAULT_LIMIT;
}
