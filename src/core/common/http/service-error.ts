import { HttpException, HttpStatus, Logger } from "@nestjs/common";
import { QueryFailedError } from "typeorm";

export function rethrowServiceError(error: unknown, logger: Logger, context: string, userMessage: string): never {
  if (error instanceof HttpException || error instanceof QueryFailedError) {
    throw error;
  }
  const stack = error instanceof Error ? error.stack : undefined;
  const message = error instanceof Error ? error.message : String(error);
  logger.error(`${context} failed: ${message}`, stack);
  throw new HttpException(userMessage, HttpStatus.INTERNAL_SERVER_ERROR);
}
