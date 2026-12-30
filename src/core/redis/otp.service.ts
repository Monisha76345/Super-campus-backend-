import { randomBytes, randomInt } from "crypto";
import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  ACTIVATION_KEY_PREFIX,
  APPLE_LINK_KEY_PREFIX,
  OTP_DIGITS,
  OTP_KEY_PREFIX,
  OTP_MAX_ATTEMPTS,
  OTP_TOKEN_BYTES,
  OTP_TOKEN_TTL_SECONDS,
  OTP_TTL_SECONDS,
  OTP_UPPER_BOUND,
  PASSWORD_RESET_KEY_PREFIX,
} from "./constants/otp.constants";
import { RedisService } from "./redis.service";
import { ActivationClaim, AppleLinkClaim, OtpRecord, PasswordResetClaim } from "./types/otp.types";

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(private readonly redis: RedisService) {}

  async issue(key: string, personalEmail?: string): Promise<string> {
    try {
      this.logger.debug(`Issuing a verification code for key=${key}`);
      const otp = randomInt(0, OTP_UPPER_BOUND).toString().padStart(OTP_DIGITS, "0");
      const record: OtpRecord = { otp, attempts: 0, personalEmail };
      await this.redis.set(this.otpKey(key), record, OTP_TTL_SECONDS);
      return otp;
    } catch (error) {
      rethrowServiceError(error, this.logger, `OtpService.issue key=${key}`, "Could not create a verification code");
    }
  }

  async check(key: string, otp: string, personalEmail?: string): Promise<boolean> {
    try {
      this.logger.debug(`Checking a verification code for key=${key}`);
      const record = await this.redis.get<OtpRecord>(this.otpKey(key));
      if (!record) {
        return false;
      }
      if (personalEmail && record.personalEmail && record.personalEmail !== personalEmail) {
        return false;
      }
      if (record.otp !== otp) {
        record.attempts += 1;
        if (record.attempts >= OTP_MAX_ATTEMPTS) {
          await this.redis.del(this.otpKey(key));
        } else {
          await this.redis.set(this.otpKey(key), record, OTP_TTL_SECONDS);
        }
        return false;
      }
      await this.redis.del(this.otpKey(key));
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `OtpService.check key=${key}`, "Could not verify the code");
    }
  }

  async saveActivation(claim: ActivationClaim): Promise<string> {
    try {
      this.logger.debug(`Saving activation claim tenantId=${claim.tenantId} directoryId=${claim.directoryId}`);
      const token = randomBytes(OTP_TOKEN_BYTES).toString("hex");
      await this.redis.set(this.activationKey(token), claim, OTP_TOKEN_TTL_SECONDS);
      return token;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OtpService.saveActivation tenantId=${claim.tenantId} directoryId=${claim.directoryId}`,
        "Could not start account activation",
      );
    }
  }

  async takeActivation(token: string): Promise<ActivationClaim | null> {
    try {
      this.logger.debug("Redeeming an activation token");
      const claim = await this.redis.get<ActivationClaim>(this.activationKey(token));
      if (!claim) {
        return null;
      }
      await this.redis.del(this.activationKey(token));
      return claim;
    } catch (error) {
      rethrowServiceError(error, this.logger, "OtpService.takeActivation", "Could not read the activation request");
    }
  }

  async savePasswordReset(claim: PasswordResetClaim): Promise<string> {
    try {
      this.logger.debug(`Saving password reset claim tenantId=${claim.tenantId} userId=${claim.userId}`);
      const token = randomBytes(OTP_TOKEN_BYTES).toString("hex");
      await this.redis.set(this.resetKey(token), claim, OTP_TOKEN_TTL_SECONDS);
      return token;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OtpService.savePasswordReset tenantId=${claim.tenantId} userId=${claim.userId}`,
        "Could not start the password reset",
      );
    }
  }

  async takePasswordReset(token: string): Promise<PasswordResetClaim | null> {
    try {
      this.logger.debug("Redeeming a password reset token");
      const claim = await this.redis.get<PasswordResetClaim>(this.resetKey(token));
      if (!claim) {
        return null;
      }
      await this.redis.del(this.resetKey(token));
      return claim;
    } catch (error) {
      rethrowServiceError(error, this.logger, "OtpService.takePasswordReset", "Could not read the password reset request");
    }
  }

  async saveAppleLink(claim: AppleLinkClaim): Promise<string> {
    try {
      this.logger.debug(`Saving Apple link claim tenantId=${claim.tenantId}`);
      const token = randomBytes(OTP_TOKEN_BYTES).toString("hex");
      await this.redis.set(this.appleLinkKey(token), claim, OTP_TOKEN_TTL_SECONDS);
      return token;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OtpService.saveAppleLink tenantId=${claim.tenantId}`,
        "Could not start Apple account linking",
      );
    }
  }

  async peekAppleLink(token: string): Promise<AppleLinkClaim | null> {
    try {
      this.logger.debug("Checking an Apple link token");
      return await this.redis.get<AppleLinkClaim>(this.appleLinkKey(token));
    } catch (error) {
      rethrowServiceError(error, this.logger, "OtpService.peekAppleLink", "Could not read the Apple link session");
    }
  }

  async takeAppleLink(token: string): Promise<AppleLinkClaim | null> {
    try {
      this.logger.debug("Redeeming an Apple link token");
      const claim = await this.redis.get<AppleLinkClaim>(this.appleLinkKey(token));
      if (!claim) {
        return null;
      }
      await this.redis.del(this.appleLinkKey(token));
      return claim;
    } catch (error) {
      rethrowServiceError(error, this.logger, "OtpService.takeAppleLink", "Could not read the Apple link session");
    }
  }

  private otpKey(key: string): string {
    return `${OTP_KEY_PREFIX}${key}`;
  }

  private activationKey(token: string): string {
    return `${ACTIVATION_KEY_PREFIX}${token}`;
  }

  private resetKey(token: string): string {
    return `${PASSWORD_RESET_KEY_PREFIX}${token}`;
  }

  private appleLinkKey(token: string): string {
    return `${APPLE_LINK_KEY_PREFIX}${token}`;
  }
}
