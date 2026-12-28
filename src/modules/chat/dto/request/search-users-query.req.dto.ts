import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";

export class SearchUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: "Free text matched against name, USN, and college email" })
  @IsOptional()
  @IsString({ message: "query must be text" })
  query?: string;
}
