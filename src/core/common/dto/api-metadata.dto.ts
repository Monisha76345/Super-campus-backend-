import { ApiPropertyOptional } from "@nestjs/swagger";
import { ApiPaginationDto } from "./api-pagination.dto";

export class ApiMetadataDto {
  @ApiPropertyOptional({ type: ApiPaginationDto, nullable: true })
  pagination: ApiPaginationDto | null;
}
