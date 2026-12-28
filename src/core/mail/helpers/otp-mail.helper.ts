import { OTP_EMAIL_EXPIRY_MINUTES } from "../constants/mail.constants";
import { MailContent } from "../types/mail.types";

export function buildOtpMail(otp: string): MailContent {
  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #080B11; padding: 32px 16px;">
        <div style="max-width: 480px; margin: 0 auto; background-color: #0F172A; border-radius: 18px; padding: 32px; border: 1px solid #1E293B; text-align: center;">
          <div style="margin-bottom: 20px;">
            <span style="font-size: 22px; font-weight: 800; color: #38BDF8; letter-spacing: -0.5px;">Supercampus</span>
          </div>
          <h2 style="color: #F8FAFC; font-size: 20px; font-weight: 700; margin: 0 0 10px 0;">Password Reset Code</h2>
          <p style="color: #94A3B8; font-size: 14px; margin: 0 0 24px 0; line-height: 22px;">
            Use the 6-digit verification code below to reset your campus account password.
          </p>
          <div style="background-color: #111827; border: 1.5px solid #2563EB; border-radius: 12px; padding: 18px 24px; margin: 0 auto 24px auto; display: inline-block;">
            <span style="font-family: monospace, Courier; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #38BDF8;">${otp}</span>
          </div>
          <p style="color: #64748B; font-size: 13px; margin: 0; line-height: 20px;">
            This code will expire in <strong>${OTP_EMAIL_EXPIRY_MINUTES} minutes</strong>. If you did not request a password reset, please ignore this email.
          </p>
        </div>
      </div>
    `;

  return {
    subject: `${otp} is your Supercampus verification code`,
    text: `Your Supercampus verification code is ${otp}. It expires in ${OTP_EMAIL_EXPIRY_MINUTES} minutes.`,
    html,
  };
}
