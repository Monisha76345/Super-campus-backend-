import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { isPaginatedResult } from "../http/paginated";
import { PaginatedResult } from "../types/pagination.types";
import { ApiMetadataDto } from "./api-metadata.dto";

export class ApiResponseDto<T = unknown> {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: "Success" })
  message: string;

  @ApiPropertyOptional({ nullable: true })
  data: T | null;

  @ApiPropertyOptional({ example: null })
  errorCode?: string | null;

  @ApiProperty({ type: ApiMetadataDto })
  metadata: ApiMetadataDto;

  constructor(partial: Partial<ApiResponseDto<T>>) {
    Object.assign(this, partial);
  }

  static success<T>(data: PaginatedResult<T>, message?: string): ApiResponseDto<T[]>;
  static success<T>(data: T | null, message?: string): ApiResponseDto<T>;
  static success<T>(data: T | PaginatedResult<T> | null, message = "Success"): ApiResponseDto<T | T[]> {
    if (isPaginatedResult(data)) {
      return new ApiResponseDto<T[]>({
        success: true,
        message,
        data: data.items as T[],
        errorCode: null,
        metadata: { pagination: data.pagination },
      });
    }
    return new ApiResponseDto<T>({
      success: true,
      message,
      data: data as T | null,
      errorCode: null,
      metadata: { pagination: null },
    });
  }

  static error(message: string, errorCode?: string, data: unknown = null): ApiResponseDto<unknown> {
    return new ApiResponseDto({
      success: false,
      message,
      data,
      errorCode: errorCode ?? null,
      metadata: { pagination: null },
    });
  }
}
