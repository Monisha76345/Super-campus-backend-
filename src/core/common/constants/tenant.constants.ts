/**
 * Campus / tenant defaults from env. Never hardcode a campus code in business logic.
 */

export function requiredDefaultTenantId(): string {
  const id = process.env.DEFAULT_TENANT_ID?.trim();
  if (!id) {
    throw new Error("DEFAULT_TENANT_ID is not set");
  }
  return id;
}

export function defaultCampusDisplayName(): string {
  return process.env.DEFAULT_CAMPUS_NAME?.trim() || "Campus";
}

/** e.g. nmit → NMIT_EMAIL_DOMAIN from env */
export function emailDomainForTenant(tenantId: string): string | undefined {
  const key = `${tenantId.trim().toUpperCase()}_EMAIL_DOMAIN`;
  const configured = process.env[key]?.trim().toLowerCase().replace(/^@/, "");
  if (configured) return configured;
  const fallback = process.env.DEFAULT_EMAIL_DOMAIN?.trim().toLowerCase().replace(/^@/, "");
  return fallback || undefined;
}

export function campusAdminEmail(tenantId?: string): string {
  const tenant = (tenantId || process.env.DEFAULT_TENANT_ID || "").trim();
  const domain = tenant ? emailDomainForTenant(tenant) : process.env.DEFAULT_EMAIL_DOMAIN?.trim();
  if (domain) {
    return `campus.admin@${domain.replace(/^@/, "").toLowerCase()}`;
  }
  return "campus.admin@localhost";
}
