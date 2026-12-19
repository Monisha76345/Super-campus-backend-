import { PAGINATED_RESULT_KIND } from "../constants/pagination.constants";
import { ApiPaginationDto } from "../dto/api-pagination.dto";
import { PageInput, PaginatedResult } from "../types/pagination.types";

export function paginated<T>(items: T[], input: PageInput): PaginatedResult<T> {
  return { kind: PAGINATED_RESULT_KIND, items, pagination: ApiPaginationDto.from(input) };
}

export function isPaginatedResult(value: unknown): value is PaginatedResult<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value as PaginatedResult<unknown>).kind === PAGINATED_RESULT_KIND
  );
}
