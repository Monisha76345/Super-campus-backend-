import { registerAs } from "@nestjs/config";

export default registerAs("tenant", () => ({
  /** Campus used when a public auth flow has no campus on the request. Empty when not configured. */
  defaultTenantId: (process.env.DEFAULT_TENANT_ID || "").trim(),
}));
