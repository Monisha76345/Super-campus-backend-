import { Injectable } from "@nestjs/common";
import { tenantStorage } from "./tenant-als";

export function runWithTenant<T>(tenantId: string | null, fn: () => T): T {
  return tenantStorage.run({ tenantId }, fn);
}

@Injectable()
export class TenantContextService {
  setTenantId(tenantId: string): void {
    const state = tenantStorage.getStore();
    if (state) {
      state.tenantId = tenantId;
      return;
    }
    tenantStorage.enterWith({ tenantId });
  }

  getTenantId(): string {
    const tenantId = tenantStorage.getStore()?.tenantId;
    if (!tenantId) {
      throw new Error("Tenant context is not set. Send X-Tenant-Id or a token that includes tenantId.");
    }
    return tenantId;
  }
}
