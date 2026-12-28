import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";

export class DocumentListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: "community", description: "Required. Kept optional here so a missing value gets the service's message." })
  @IsOptional()
  @IsString({ message: "entityType must be text" })
  entityType?: string;

  @ApiPropertyOptional({ example: "post-1", description: "Required. Kept optional here so a missing value gets the service's message." })
  @IsOptional()
  @IsString({ message: "entityId must be text" })
  entityId?: string;

  @ApiPropertyOptional({ example: "community" })
  @IsOptional()
  @IsString({ message: "refType must be text" })
  refType?: string;

  @ApiPropertyOptional({ example: "1" })
  @IsOptional()
  @IsString({ message: "refId must be text" })
  refId?: string;
}
