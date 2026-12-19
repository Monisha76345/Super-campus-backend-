import { ConsoleLogger } from "@nestjs/common";
import { getCorrelationId } from "./request-context";

function withCorrelationId(message: unknown): unknown {
  const correlationId = getCorrelationId();
  return correlationId && typeof message === "string" ? `[cid=${correlationId}] ${message}` : message;
}

export class CorrelationLogger extends ConsoleLogger {
  log(message: unknown, ...optionalParams: unknown[]): void {
    super.log(withCorrelationId(message), ...optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    super.error(withCorrelationId(message), ...optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    super.warn(withCorrelationId(message), ...optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    super.debug(withCorrelationId(message), ...optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    super.verbose(withCorrelationId(message), ...optionalParams);
  }
}
