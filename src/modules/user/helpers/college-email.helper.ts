import { HttpException, HttpStatus } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { FALLBACK_TENANT_EMAIL_DOMAIN, FALLBACK_TENANT_ID } from "../constants/user.constants";

/** Campus mail domain, for example nmit → nmit.ac.in. */
export function collegeEmailDomain(config: ConfigService, tenantId: string): string {
  const configured = config
    .get<string>(`${tenantId.toUpperCase()}_EMAIL_DOMAIN`)
    ?.trim()
    .toLowerCase()
    .replace(/^@/, "");
  if (configured) {
    return configured;
  }
  if (tenantId.toLowerCase() === FALLBACK_TENANT_ID) {
    return FALLBACK_TENANT_EMAIL_DOMAIN;
  }
  throw new HttpException(`College email domain is not configured for ${tenantId}`, HttpStatus.BAD_REQUEST);
}

export function isCollegeEmail(email: string, domain: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${domain}`);
}
