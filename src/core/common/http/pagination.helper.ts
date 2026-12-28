import { PaginationQueryDto } from "../dto/pagination-query.req.dto";
import { PageWindow } from "../types/pagination.types";

export function toPageWindow(query: PaginationQueryDto): PageWindow {
  return { skip: (query.page - 1) * query.limit, take: query.limit };
}
