import { HttpException, HttpStatus } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  FALLBACK_TENANT_EMAIL_DOMAIN,
  FALLBACK_TENANT_EMAIL_DOMAINS,
  FALLBACK_TENANT_ID,
} from "../constants/user.constants";

function normalizeDomainList(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }
  return [
    ...new Set(
      raw
        .split(",")
        .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
        .filter(Boolean),
    ),
  ];
}

/** Primary campus mail domain used for directory import validation and templates, e.g. nmit -> nmit.ac.in. */
export function collegeEmailDomain(config: ConfigService, tenantId: string): string {
  const configured = normalizeDomainList(config.get<string>(`${tenantId.toUpperCase()}_EMAIL_DOMAIN`));
  if (configured.length) {
    return configured[0];
  }
  if (tenantId.toLowerCase() === FALLBACK_TENANT_ID) {
    return FALLBACK_TENANT_EMAIL_DOMAIN;
  }
  throw new HttpException(`College email domain is not configured for ${tenantId}`, HttpStatus.BAD_REQUEST);
}

/** All allowed institutional mail domains for login/OAuth, including @nmit.ac.in and @nitte.edu.in. */
export function allowedCollegeEmailDomains(config: ConfigService, tenantId: string): string[] {
  const prefix = tenantId.toUpperCase();
  const configured = [
    ...normalizeDomainList(config.get<string>(`${prefix}_EMAIL_DOMAINS`)),
    ...normalizeDomainList(config.get<string>(`${prefix}_EMAIL_DOMAIN`)),
    ...normalizeDomainList(config.get<string>("GOOGLE_ALLOWED_DOMAINS")),
  ];
  const unique = [...new Set(configured)];
  if (unique.length) {
    if (tenantId.toLowerCase() === FALLBACK_TENANT_ID) {
      return [...new Set([...unique, ...FALLBACK_TENANT_EMAIL_DOMAINS])];
    }
    return unique;
  }
  if (tenantId.toLowerCase() === FALLBACK_TENANT_ID) {
    return [...FALLBACK_TENANT_EMAIL_DOMAINS];
  }
  throw new HttpException(`College email domain is not configured for ${tenantId}`, HttpStatus.BAD_REQUEST);
}

export function isCollegeEmail(email: string, domainOrDomains: string | readonly string[]): boolean {
  const normalized = email.trim().toLowerCase();
  const domains = typeof domainOrDomains === "string" ? [domainOrDomains] : domainOrDomains;
  return domains.some((domain) => normalized.endsWith(`@${domain.trim().toLowerCase().replace(/^@/, "")}`));
}
