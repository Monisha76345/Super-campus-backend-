import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Request, Response } from "express";
import { QueryFailedError } from "typeorm";
import { EnvService } from "../../../config/env.service";
import { ApiResponseDto } from "../dto/api-response.dto";
import {
  ErrorCode,
  HttpUserMessage,
  defaultErrorForStatus,
  isGenericHttpMessage,
} from "../http/http-messages";
import { UserFacingInternalError } from "../http/service-error";
import type { ValidationIssue } from "../http/validation-errors";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly env: EnvService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const normalized = this.normalize(exception);

    if (normalized.statusCode >= 500) {
      this.logger.error(
        `${normalized.error} path=${request.originalUrl}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(
        `${normalized.error} status=${normalized.statusCode} path=${request.originalUrl}`,
      );
    }

    const body = ApiResponseDto.error(
      normalized.error,
      normalized.code,
      normalized.details,
    );

    response.status(normalized.statusCode).json(body);
  }

  private normalize(exception: unknown): {
    statusCode: number;
    code: string;
    error: string;
    details: ValidationIssue[] | null;
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const payload = exception.getResponse();
      const parsed = this.parseHttpPayload(payload, exception.message);
      const fallback = defaultErrorForStatus(statusCode);
      const error =
        statusCode >= 500 &&
        this.env.isProduction &&
        !(exception instanceof UserFacingInternalError)
          ? fallback.message
          : isGenericHttpMessage(parsed.message)
            ? fallback.message
            : parsed.message;

      return {
        statusCode,
        code: parsed.code ?? fallback.code,
        error,
        details: parsed.details,
      };
    }

    if (exception instanceof QueryFailedError) {
      const errno = (exception.driverError as { errno?: number } | undefined)?.errno;
      if (errno === 1062) {
        return {
          statusCode: HttpStatus.CONFLICT,
          code: ErrorCode.CONFLICT,
          error: HttpUserMessage.CONFLICT,
          details: null,
        };
      }

      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ErrorCode.DATABASE_ERROR,
        error: HttpUserMessage.DATABASE,
        details: null,
      };
    }

    if (exception instanceof Error) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ErrorCode.INTERNAL_ERROR,
        error: this.env.isProduction ? HttpUserMessage.INTERNAL : exception.message,
        details: null,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCode.INTERNAL_ERROR,
      error: HttpUserMessage.INTERNAL,
      details: null,
    };
  }

  private parseHttpPayload(
    payload: string | object,
    fallback: string,
  ): {
    message: string;
    code?: string;
    details: ValidationIssue[] | null;
  } {
    if (typeof payload === "string") {
      return { message: payload, details: null };
    }

    if (!payload || typeof payload !== "object") {
      return { message: fallback, details: null };
    }

    const record = payload as {
      message?: unknown;
      code?: unknown;
      errorCode?: unknown;
      details?: unknown;
    };

    const details = Array.isArray(record.details)
      ? record.details.filter(
          (item): item is ValidationIssue =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as ValidationIssue).field === "string" &&
            typeof (item as ValidationIssue).message === "string",
        )
      : null;

    let message = fallback;
    if (typeof record.message === "string" && record.message.length > 0) {
      message = record.message;
    } else if (Array.isArray(record.message)) {
      const joined = record.message
        .filter((item): item is string => typeof item === "string")
        .join("; ");
      if (joined.length > 0) {
        message = joined;
      }
    }

    const code =
      typeof record.code === "string"
        ? record.code
        : typeof record.errorCode === "string"
          ? record.errorCode
          : undefined;

    return {
      message,
      code,
      details: details && details.length > 0 ? details : null,
    };
  }
}
