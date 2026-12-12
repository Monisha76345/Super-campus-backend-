export interface OtpRecord {
  otp: string;
  attempts: number;
  personalEmail?: string;
}

export interface ActivationClaim {
  tenantId: string;
  directoryId: string;
  email: string;
}

export interface PasswordResetClaim {
  tenantId: string;
  userId: string;
  directoryId: string;
  email: string;
}