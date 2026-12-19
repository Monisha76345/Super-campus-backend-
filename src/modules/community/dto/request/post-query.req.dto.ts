import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";

export class PostQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: "Filter tab: campus, following, clubs" })
  @IsString({ message: "tab must be text" })
  @IsOptional()
  tab?: string;
}
