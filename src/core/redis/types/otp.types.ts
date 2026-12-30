export type OtpRecord = {
  otp: string;
  attempts: number;
  personalEmail?: string;
};

export type ActivationClaim = {
  tenantId: string;
  directoryId: string;
  email: string;
};

export type PasswordResetClaim = {
  tenantId: string;
  userId: string;
  directoryId: string;
  email: string;
};

export type AppleLinkClaim = {
  tenantId: string;
  appleSub: string;
};
