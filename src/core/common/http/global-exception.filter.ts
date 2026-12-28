import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from "@nestjs/common";
import { Request, Response } from "express";
import { ApiResponseDto } from "../dto/api-response.dto";
import { errorCodeFor, resolveError } from "./exception-response.helper";

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request & { user?: { sub?: string } }>();
    const { status, message, details } = resolveError(exception);
    const context = `${request.method} ${request.originalUrl} status=${status} userId=${request.user?.sub ?? "anonymous"}`;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const stack = exception instanceof Error ? exception.stack : undefined;
      const reason = exception instanceof Error ? exception.message : String(exception);
      this.logger.error(`${context} failed: ${reason}`, stack);
    } else {
      this.logger.warn(`${context} rejected: ${message}`);
    }

    if (response.headersSent) {
      return;
    }
    response
      .status(status)
      .json(ApiResponseDto.error(message, errorCodeFor(status, details !== null), details ? { details } : null));
  }
}
