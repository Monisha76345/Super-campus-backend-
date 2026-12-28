import { SPORTS_ADMIN_ROLES } from "../constants/sports.constants";

export function isSportsAdmin(roles: string[] | undefined): boolean {
  const normalizedRoles = (roles || []).map((role) => role.toUpperCase());
  return SPORTS_ADMIN_ROLES.some((role) => normalizedRoles.includes(role));
}
