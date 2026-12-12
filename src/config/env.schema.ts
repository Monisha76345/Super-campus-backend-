import { z } from "zod";

const booleanish = z.union([z.boolean(), z.string()]).transform((value) => {
  if (typeof value === "boolean") {
    return value;
  }
  const normalized = value.toLowerCase().trim();
  if (["true", "1", "yes", "on"].includes(normalized)) {
    return true;
  }
  if (["false", "0", "no", "off", ""].includes(normalized)) {
    return false;
  }
  throw new Error(`Invalid boolean value: ${value}`);
});

const emptyToUndefined = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  });

/**
 * Known env keys for Supercampus Nest API.
 * Unknown keys (e.g. `nmit.LOCAL.DB_DATABASE`) pass through via `.passthrough()`.
 */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3001),
    API_PREFIX: z.string().min(1).default("api/v1"),
    CORS_ORIGIN: emptyToUndefined,
    TENANT_HEADER: z.string().min(1).default("X-Tenant-Id"),

    JWT_ACCESS_SECRET: emptyToUndefined,
    JWT_SECRET: emptyToUndefined,
    JWT_ACCESS_EXPIRES_IN: z.string().min(1).default("7d"),
    JWT_EXPIRES_IN: z.string().min(1).default("7d"),
    JWT_REFRESH_SECRET: emptyToUndefined,
    JWT_REFRESH_EXPIRES_IN: z.string().min(1).default("7d"),
    REFRESH_EXPIRY: emptyToUndefined,

    DB_TYPE: z.string().min(1).default("mysql"),
    DB_HOST: z.string().min(1).default("127.0.0.1"),
    DB_PORT: z.coerce.number().int().positive().default(3306),
    DB_USERNAME: z.string().min(1).default("root"),
    DB_PASSWORD: z.string().optional().default(""),
    DB_DATABASE: emptyToUndefined,
    DB_SYNCHRONIZE: booleanish.default(false),
    DB_DATABASE_PREFIX: emptyToUndefined,
    ENVIRONMENT: emptyToUndefined,
    NAMESPACES: emptyToUndefined,

    DEFAULT_TENANT_ID: z.string().trim().min(1, "DEFAULT_TENANT_ID is required"),
    DEFAULT_CAMPUS_NAME: z.string().trim().min(1).default("Campus"),
    DEFAULT_EMAIL_DOMAIN: emptyToUndefined,

    REDIS_HOST: z.string().min(1).default("127.0.0.1"),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_PASSWORD: z.string().optional().default(""),
    REDIS_DB: z.coerce.number().int().min(0).default(0),
    REDIS_KEY_PREFIX: z.string().optional().default("supercampus"),

    MINIO_ENDPOINT: z.string().min(1).default("127.0.0.1"),
    MINIO_PORT: z.coerce.number().int().positive().default(9000),
    MINIO_USE_SSL: booleanish.default(false),
    MINIO_ACCESS_KEY: z.string().min(1).default("minioadmin"),
    MINIO_SECRET_KEY: z.string().min(1).default("minioadmin"),
    MINIO_BUCKET: z.string().min(1).default("supercampus-storage"),

    SMTP_HOST: emptyToUndefined,
    SMTP_PORT: emptyToUndefined,
    SMTP_SECURE: emptyToUndefined,
    SMTP_USER: emptyToUndefined,
    SMTP_USERNAME: emptyToUndefined,
    SMTP_PASS: emptyToUndefined,
    SMTP_PASSWORD: emptyToUndefined,
    SMTP_FROM: emptyToUndefined,

    LOCAL_LOGIN_EMAIL: emptyToUndefined,
    LOCAL_LOGIN_PASSWORD: emptyToUndefined,
    LOCAL_LOGIN_USER_ID: emptyToUndefined,
    LOCAL_LOGIN_FULL_NAME: emptyToUndefined,
    LOCAL_LOGIN_ROLE: emptyToUndefined,

    NOTIFICATION_IN_APP_MAX_PER_USER: z.coerce.number().int().positive().default(100),

    CHANGEPAY_BASE_URL: emptyToUndefined,
    CHANGEPAY_THIRD_PARTY_ID: emptyToUndefined,
    CHANGEPAY_EXTERNAL_TOKEN: emptyToUndefined,
    CHANGEPAY_CLUSTER_ID: emptyToUndefined,
    CHANGEPAY_APP_NAME: z.string().min(1).default("SuperCampus"),
    CHANGEPAY_DEFAULT_CUSTOMER_PHONE: emptyToUndefined,

    SMS_API_URL: emptyToUndefined,
    SMS_USERNAME: emptyToUndefined,
    SMS_PASSWORD: emptyToUndefined,
    SMS_SECURE_KEY: emptyToUndefined,
    SMS_SENDER_ID: emptyToUndefined,
    FAST2SMS_API_KEY: emptyToUndefined,
  })
  .passthrough()
  .superRefine((data, ctx) => {
    const accessSecret = data.JWT_ACCESS_SECRET || data.JWT_SECRET;
    if (!accessSecret) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_ACCESS_SECRET"],
        message: "Set JWT_ACCESS_SECRET (or legacy JWT_SECRET)",
      });
    }

    const refreshSecret = data.JWT_REFRESH_SECRET;
    if (!refreshSecret) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_REFRESH_SECRET"],
        message: "Set JWT_REFRESH_SECRET",
      });
    }

    const hasDbName = Boolean(data.DB_DATABASE?.trim());
    const hasNamespaces = Boolean(data.NAMESPACES?.trim());
    const hasPrefix = Boolean(data.DB_DATABASE_PREFIX?.trim());
    if (!hasDbName && !hasNamespaces && !hasPrefix) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DB_DATABASE"],
        message: "Set DB_DATABASE, or NAMESPACES / DB_DATABASE_PREFIX for multi-campus",
      });
    }

    const tenant = data.DEFAULT_TENANT_ID.trim().toUpperCase();
    const tenantDomainKey = `${tenant}_EMAIL_DOMAIN`;
    const tenantDomain = String((data as Record<string, unknown>)[tenantDomainKey] ?? "").trim();
    const defaultDomain = data.DEFAULT_EMAIL_DOMAIN?.trim() ?? "";
    if (!tenantDomain && !defaultDomain) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [tenantDomainKey],
        message: `Set ${tenantDomainKey} or DEFAULT_EMAIL_DOMAIN for college email login`,
      });
    }

    const changePayParts = [
      data.CHANGEPAY_BASE_URL,
      data.CHANGEPAY_THIRD_PARTY_ID,
      data.CHANGEPAY_EXTERNAL_TOKEN,
      data.CHANGEPAY_CLUSTER_ID,
    ];
    const setCount = changePayParts.filter(Boolean).length;
    if (setCount > 0 && setCount < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["CHANGEPAY_BASE_URL"],
        message:
          "ChangePay requires CHANGEPAY_BASE_URL, CHANGEPAY_THIRD_PARTY_ID, CHANGEPAY_EXTERNAL_TOKEN, and CHANGEPAY_CLUSTER_ID together",
      });
    }

    if (data.NODE_ENV === "production") {
      if (data.DB_SYNCHRONIZE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DB_SYNCHRONIZE"],
          message: "DB_SYNCHRONIZE must be false in production",
        });
      }
      const weak = ["change-me", "change-me-access-secret", "change-me-refresh-secret"];
      if (accessSecret && (accessSecret.length < 24 || weak.includes(accessSecret))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_ACCESS_SECRET"],
          message: "Use a strong JWT_ACCESS_SECRET in production (min 24 chars)",
        });
      }
      if (refreshSecret && (refreshSecret.length < 24 || weak.includes(refreshSecret))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_REFRESH_SECRET"],
          message: "Use a strong JWT_REFRESH_SECRET in production (min 24 chars)",
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;
