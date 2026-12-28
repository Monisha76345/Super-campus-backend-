import { ROLES } from "src/core/common/constants/roles";
import { DEFAULT_SELLER_NAME, MARKETPLACE_ADMIN_ROLE_ALIASES } from "../constants/marketplace.constants";
import { MarketplaceMemberPayload } from "../types/marketplace.types";

function collectRoles(user: MarketplaceMemberPayload): string[] {
  const roles: string[] = Array.isArray(user.roles)
    ? [...user.roles]
    : typeof user.role === "string"
      ? [user.role]
      : [];
  if (typeof user.role === "string" && !roles.includes(user.role)) {
    roles.push(user.role);
  }
  return roles;
}

export function isMarketplaceAdmin(user: MarketplaceMemberPayload): boolean {
  return collectRoles(user).some((role) => {
    const normalized = String(role).toLowerCase().trim();
    return (
      MARKETPLACE_ADMIN_ROLE_ALIASES.includes(normalized) ||
      role === ROLES.CAMPUS_ADMIN ||
      role === ROLES.SUPER_ADMIN
    );
  });
}

export function resolveSellerName(user: MarketplaceMemberPayload): string {
  return user.name || user.fullName || user.email?.split("@")[0] || DEFAULT_SELLER_NAME;
}
