import { HttpException, HttpStatus } from "@nestjs/common";
import { QueryFailedError } from "typeorm";
import { ERROR_CODES, ERROR_MESSAGES, MYSQL_DUPLICATE_ENTRY_CODE } from "../constants/http.constants";
import { ResolvedError } from "../types/http.types";

function readHttpExceptionMessage(exception: HttpException): Omit<ResolvedError, "status"> {
  const body = exception.getResponse();
  if (typeof body === "string") {
    return { message: body, details: null };
  }
  const bodyMessage = (body as { message?: unknown }).message;
  if (Array.isArray(bodyMessage)) {
    const details = bodyMessage.map((item) => String(item));
    return { message: details.join(", "), details };
  }
  if (typeof bodyMessage === "string" && bodyMessage.trim()) {
    return { message: bodyMessage, details: null };
  }
  return { message: exception.message, details: null };
}

function isDuplicateEntry(error: QueryFailedError): boolean {
  const driverError = error.driverError as { code?: string } | undefined;
  return driverError?.code === MYSQL_DUPLICATE_ENTRY_CODE;
}

export function resolveError(exception: unknown): ResolvedError {
  if (exception instanceof HttpException) {
    return { status: exception.getStatus(), ...readHttpExceptionMessage(exception) };
  }
  if (exception instanceof QueryFailedError && isDuplicateEntry(exception)) {
    return { status: HttpStatus.CONFLICT, message: ERROR_MESSAGES.DUPLICATE_RECORD, details: null };
  }
  return { status: HttpStatus.INTERNAL_SERVER_ERROR, message: ERROR_MESSAGES.UNEXPECTED, details: null };
}

export function errorCodeFor(status: number, hasDetails: boolean): string {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return hasDetails ? ERROR_CODES.VALIDATION_ERROR : ERROR_CODES.BAD_REQUEST;
    case HttpStatus.UNAUTHORIZED:
      return ERROR_CODES.UNAUTHORIZED;
    case HttpStatus.FORBIDDEN:
      return ERROR_CODES.FORBIDDEN;
    case HttpStatus.NOT_FOUND:
      return ERROR_CODES.NOT_FOUND;
    case HttpStatus.CONFLICT:
      return ERROR_CODES.CONFLICT;
    case HttpStatus.PAYLOAD_TOO_LARGE:
      return ERROR_CODES.PAYLOAD_TOO_LARGE;
    case HttpStatus.TOO_MANY_REQUESTS:
      return ERROR_CODES.TOO_MANY_REQUESTS;
    case HttpStatus.BAD_GATEWAY:
      return ERROR_CODES.BAD_GATEWAY;
    case HttpStatus.SERVICE_UNAVAILABLE:
      return ERROR_CODES.SERVICE_UNAVAILABLE;
    default:
      return status >= HttpStatus.INTERNAL_SERVER_ERROR ? ERROR_CODES.INTERNAL_ERROR : ERROR_CODES.BAD_REQUEST;
  }
}
