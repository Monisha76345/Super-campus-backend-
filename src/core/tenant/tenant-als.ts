import { AsyncLocalStorage } from "async_hooks";
import type { TenantState } from "./types/tenant.types";

export const tenantStorage = new AsyncLocalStorage<TenantState>();
