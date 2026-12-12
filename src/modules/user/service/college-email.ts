import { BadRequestException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { emailDomainForTenant } from "src/core/common/constants/tenant.constants";

/** Campus mail domain from `{TENANT}_EMAIL_DOMAIN` or `DEFAULT_EMAIL_DOMAIN`. */
export function collegeEmailDomain(config: ConfigService, tenantId: string): string {
  const configured = config
    .get<string>(`${tenantId.toUpperCase()}_EMAIL_DOMAIN`)
    ?.trim()
    .toLowerCase()
    .replace(/^@/, "");
  if (configured) {
    return configured;
  }
  const fromEnv = emailDomainForTenant(tenantId);
  if (fromEnv) {
    return fromEnv;
  }
  const defaultDomain = config.get<string>("DEFAULT_EMAIL_DOMAIN")?.trim().toLowerCase().replace(/^@/, "");
  if (defaultDomain) {
    return defaultDomain;
  }
  throw new BadRequestException(`College email domain is not configured for ${tenantId}`);
}

export function isCollegeEmail(email: string, domain: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${domain}`);
}

/** Digits only, 10 to 15 characters. Returns null when the value is not a mobile number. */
export function normalizeMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }
  return digits;
}
