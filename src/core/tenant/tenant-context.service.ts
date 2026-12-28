import { Injectable } from "@nestjs/common";
import { TENANT_NOT_SET_MESSAGE } from "./constants/tenant.constants";
import { tenantStorage } from "./helpers/tenant-storage.helper";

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
      throw new Error(TENANT_NOT_SET_MESSAGE);
    }
    return tenantId;
  }
}
