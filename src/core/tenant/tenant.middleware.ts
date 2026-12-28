import { Injectable, NestMiddleware } from "@nestjs/common";
import { NextFunction, Request, Response } from "express";
import { TENANT_HEADER } from "./constants/tenant.constants";
import { runWithTenant } from "./helpers/tenant-storage.helper";

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    const header = req.headers[TENANT_HEADER];
    const tenantId = Array.isArray(header) ? header[0] : header;
    runWithTenant(tenantId ?? null, () => next());
  }
}
