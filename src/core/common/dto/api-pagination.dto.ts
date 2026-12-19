import { ApiProperty } from "@nestjs/swagger";

export class ApiPaginationDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 57 })
  total: number;

  @ApiProperty({ example: 3 })
  totalPages: number;

  @ApiProperty({ example: true })
  hasNextPage: boolean;

  @ApiProperty({ example: false })
  hasPreviousPage: boolean;

  static from(input: { page: number; limit: number; total: number }): ApiPaginationDto {
    const pagination = new ApiPaginationDto();
    pagination.page = Math.max(1, input.page);
    pagination.limit = Math.max(1, input.limit);
    pagination.total = Math.max(0, input.total);
    pagination.totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit) || 1);
    pagination.hasNextPage = pagination.page < pagination.totalPages;
    pagination.hasPreviousPage = pagination.page > 1;
    return pagination;
  }
}
