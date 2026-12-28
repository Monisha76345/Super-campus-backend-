export const SMTP_DEFAULT_PORT = "587";

export const SMTP_SECURE_ENABLED = "true";

export const MAIL_DEFAULT_FROM = "noreply@supercampus.io";

export const MAIL_SENDER_NAME = "Supercampus";

export const OTP_EMAIL_EXPIRY_MINUTES = 5;

export const SMTP_CONFIG_KEYS = {
  HOST: "SMTP_HOST",
  PORT: "SMTP_PORT",
  SECURE: "SMTP_SECURE",
  FROM: "SMTP_FROM",
  USER: "SMTP_USER",
  USERNAME: "SMTP_USERNAME",
  PASS: "SMTP_PASS",
  PASSWORD: "SMTP_PASSWORD",
} as const;
