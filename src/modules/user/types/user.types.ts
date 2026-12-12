import type { SessionAccount } from "../dto/response/session-account";

export type PasswordResetToken = { resetToken: string };

export type ThemePreference = { theme: string };

export type LoginLookup =
  | { kind: "ok"; account: SessionAccount }
  | { kind: "missing" }
  | { kind: "invalid" }
  | { kind: "pending" }
  | { kind: "awaiting-approval" }
  | { kind: "needs-mobile" }
  | { kind: "needs-otp" }
  | { kind: "use-usn" }
  | { kind: "disabled" };