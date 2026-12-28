import { Injectable, NestMiddleware } from "@nestjs/common";
import { randomUUID } from "crypto";
import { NextFunction, Request, Response } from "express";
import { CORRELATION_ID_HEADER, CORRELATION_ID_PATTERN } from "../constants/http.constants";
import { runWithRequestContext } from "./request-context";

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const header = req.headers[CORRELATION_ID_HEADER];
    const incoming = Array.isArray(header) ? header[0] : header;
    const correlationId = incoming && CORRELATION_ID_PATTERN.test(incoming) ? incoming : randomUUID();
    req.headers[CORRELATION_ID_HEADER] = correlationId;
    res.setHeader(CORRELATION_ID_HEADER, correlationId);
    runWithRequestContext({ correlationId }, () => next());
  }
}
