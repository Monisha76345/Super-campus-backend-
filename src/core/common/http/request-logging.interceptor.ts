import { CallHandler, ExecutionContext, HttpException, HttpStatus, Injectable, Logger, NestInterceptor } from "@nestjs/common";
import { Response } from "express";
import { Observable, tap } from "rxjs";
import { TENANT_HEADER } from "src/core/tenant/constants/tenant.constants";
import { LoggedRequest } from "../types/http.types";

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RequestLoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle();
    }
    const request = context.switchToHttp().getRequest<LoggedRequest>();
    const response = context.switchToHttp().getResponse<Response>();
    const startedAt = Date.now();

    return next.handle().pipe(
      tap({
        complete: () => this.logOutcome(request, response.statusCode, startedAt),
        error: (error: unknown) =>
          this.logOutcome(request, error instanceof HttpException ? error.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR, startedAt),
      }),
    );
  }

  private logOutcome(request: LoggedRequest, status: number, startedAt: number): void {
    const header = request.headers[TENANT_HEADER];
    const tenantId = request.user?.tenantId ?? (Array.isArray(header) ? header[0] : header) ?? "none";
    const userId = request.user?.sub ?? "anonymous";
    this.logger.log(
      `${request.method} ${request.originalUrl} status=${status} durationMs=${Date.now() - startedAt} userId=${userId} tenantId=${tenantId}`,
    );
  }
}
