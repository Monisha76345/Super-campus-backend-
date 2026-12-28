import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { PAGINATION_DEFAULT_LIMIT, PAGINATION_DEFAULT_PAGE, PAGINATION_MAX_LIMIT } from "../constants/pagination.constants";

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: PAGINATION_DEFAULT_PAGE, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "page must be a whole number" })
  @Min(1, { message: "page must be at least 1" })
  page: number = PAGINATION_DEFAULT_PAGE;

  @ApiPropertyOptional({ default: PAGINATION_DEFAULT_LIMIT, minimum: 1, maximum: PAGINATION_MAX_LIMIT })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "limit must be a whole number" })
  @Min(1, { message: "limit must be at least 1" })
  @Max(PAGINATION_MAX_LIMIT, { message: `limit must be at most ${PAGINATION_MAX_LIMIT}` })
  limit: number = PAGINATION_DEFAULT_LIMIT;
}
