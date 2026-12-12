import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "./env.schema";

@Injectable()
export class EnvService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true });
  }

  get isProduction(): boolean {
    return this.get("NODE_ENV") === "production";
  }

  get isDevelopment(): boolean {
    return this.get("NODE_ENV") === "development";
  }

  get defaultTenantId(): string {
    return this.get("DEFAULT_TENANT_ID");
  }

  get defaultCampusName(): string {
    return this.get("DEFAULT_CAMPUS_NAME");
  }

  /** True when all four core ChangePay keys are present. */
  get isChangePayConfigured(): boolean {
    return Boolean(
      this.get("CHANGEPAY_BASE_URL") &&
        this.get("CHANGEPAY_THIRD_PARTY_ID") &&
        this.get("CHANGEPAY_EXTERNAL_TOKEN") &&
        this.get("CHANGEPAY_CLUSTER_ID"),
    );
  }
}
