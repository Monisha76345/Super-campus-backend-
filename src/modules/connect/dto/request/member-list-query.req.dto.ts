import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";

export class MemberListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: "Filter role: all, alumni, students, faculty" })
  @IsOptional()
  @IsString({ message: "role must be text" })
  role?: string;

  @ApiPropertyOptional({ description: "Filter batch, or all / all batches" })
  @IsOptional()
  @IsString({ message: "batch must be text" })
  batch?: string;

  @ApiPropertyOptional({ description: "Free text matched against name, USN, and college email" })
  @IsOptional()
  @IsString({ message: "q must be text" })
  q?: string;
}
