import { AsyncLocalStorage } from "async_hooks";
import { TenantState } from "../types/tenant.types";

export const tenantStorage = new AsyncLocalStorage<TenantState>();

export function runWithTenant<T>(tenantId: string | null, fn: () => T): T {
  return tenantStorage.run({ tenantId }, fn);
}
