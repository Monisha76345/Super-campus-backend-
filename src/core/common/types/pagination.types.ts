import { PAGINATED_RESULT_KIND } from "../constants/pagination.constants";
import { ApiPaginationDto } from "../dto/api-pagination.dto";

export type PaginatedResult<T> = {
  readonly kind: typeof PAGINATED_RESULT_KIND;
  items: T[];
  pagination: ApiPaginationDto;
};

export type PageInput = {
  page: number;
  limit: number;
  total: number;
};

export type PageWindow = {
  skip: number;
  take: number;
};
