import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { AppleLoginReqDto } from "./dto/apple-login.req.dto";
import { AppleLoginResDto } from "./dto/apple-login.res.dto";
import { AppleLinkRequestOtpReqDto } from "./dto/apple-link-request-otp.req.dto";
import { AppleLinkVerifyReqDto } from "./dto/apple-link-verify.req.dto";
import { GoogleLoginReqDto } from "./dto/google-login.req.dto";
import { LoginReqDto } from "./dto/login.req.dto";
import { LoginResDto } from "./dto/login.res.dto";
import { ActivationTokenResDto } from "src/modules/user/dto/response/activation-token.res.dto";
import { DirectoryResDto } from "src/modules/user/dto/response/directory.res.dto";
import { OtpSentResDto } from "src/modules/user/dto/response/otp-sent.res.dto";
import { ResetTokenResDto } from "./dto/reset-token.res.dto";
import { SessionAccount } from "src/modules/user/types/user.types";
import { UserService } from "src/modules/user/service/user.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { TenantContextService } from "../tenant/tenant-context.service";
import { verifyAppleIdentityToken, verifyGoogleIdToken } from "./helpers/oauth-token.helper";
import {
  AUTH_CONFIG_KEYS,
  AUTH_MESSAGES,
  DEFAULT_THEME,
  LOCAL_ADMIN_ROLE_ALIASES,
  LOCAL_JWT_ROLE,
  LOCAL_ROLES,
  LOCAL_SUPERADMIN_ROLE,
  PRODUCTION_NODE_ENV,
} from "./constants/auth.constants";
import { LocalRole, OAuthProviderConfig } from "./types/auth.types";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly users: UserService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async login(body: LoginReqDto): Promise<LoginResDto> {
    try {
      this.logger.debug(`Login attempt tenantId=${body.tenantId ?? "default"} body=${JSON.stringify(redactSecrets(body))}`);
      const lookup = await this.users.authenticate(body.email, body.password);
      if (lookup.kind === "ok") {
        return this.issue(lookup.account);
      }
      if (lookup.kind === "pending") {
        throw new HttpException(AUTH_MESSAGES.ACCOUNT_NOT_READY, HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "awaiting-approval") {
        throw new HttpException(AUTH_MESSAGES.AWAITING_APPROVAL, HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "needs-mobile") {
        throw new HttpException(AUTH_MESSAGES.NEEDS_MOBILE, HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "needs-otp") {
        throw new HttpException(AUTH_MESSAGES.NEEDS_OTP, HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "use-usn") {
        throw new HttpException(AUTH_MESSAGES.USE_USN, HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "disabled") {
        throw new HttpException(AUTH_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "invalid") {
        throw new HttpException(AUTH_MESSAGES.INVALID_CREDENTIALS, HttpStatus.UNAUTHORIZED);
      }
      return this.localLogin(body);
    } catch (error) {
      rethrowServiceError(error, this.logger, "AuthService.login", "Could not sign you in");
    }
  }

  async requestActivation(email: string): Promise<OtpSentResDto> {
    try {
      this.logger.debug(`Requesting activation code email=${email}`);
      return await this.users.requestActivation(email);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.requestActivation email=${email}`, "Could not send the activation code");
    }
  }

  async verifyActivation(email: string, otp: string): Promise<ActivationTokenResDto> {
    try {
      this.logger.debug(`Verifying activation code email=${email}`);
      return await this.users.verifyActivation(email, otp);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.verifyActivation email=${email}`, "Could not verify the activation code");
    }
  }

  async completeActivation(activationToken: string, password: string): Promise<LoginResDto> {
    try {
      this.logger.debug("Completing account activation with an activation token");
      const account = await this.users.completeActivation(activationToken, password);
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(error, this.logger, "AuthService.completeActivation", "Could not activate your account");
    }
  }

  async requestPasswordReset(email: string): Promise<OtpSentResDto> {
    try {
      this.logger.debug(`Requesting password reset code email=${email}`);
      return await this.users.requestPasswordReset(email);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.requestPasswordReset email=${email}`, "Could not send the password reset code");
    }
  }

  async verifyPasswordReset(email: string, otp: string): Promise<ResetTokenResDto> {
    try {
      this.logger.debug(`Verifying password reset code email=${email}`);
      return await this.users.verifyPasswordReset(email, otp);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.verifyPasswordReset email=${email}`, "Could not verify the password reset code");
    }
  }

  async completePasswordReset(resetToken: string, password: string): Promise<LoginResDto> {
    try {
      this.logger.debug("Completing password reset with a reset token");
      const account = await this.users.completePasswordReset(resetToken, password);
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(error, this.logger, "AuthService.completePasswordReset", "Could not reset your password");
    }
  }

  async claimAlumni(usn: string, mobile: string, tenantId?: string): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`Submitting alumni claim usn=${usn} tenantId=${tenantId ?? "context"}`);
      return await this.users.claimAlumni(this.campusId(tenantId), usn, mobile);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.claimAlumni usn=${usn}`, "Could not submit the alumni claim");
    }
  }

  async requestAlumniOtp(usn: string, mobile: string, tenantId?: string): Promise<OtpSentResDto> {
    try {
      this.logger.debug(`Requesting alumni code usn=${usn} tenantId=${tenantId ?? "context"}`);
      return await this.users.requestAlumniOtp(this.campusId(tenantId), usn, mobile);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.requestAlumniOtp usn=${usn}`, "Could not send the alumni code");
    }
  }

  async completeAlumni(
    usn: string,
    mobile: string,
    otp: string,
    password: string,
    tenantId?: string,
  ): Promise<LoginResDto> {
    try {
      this.logger.debug(`Completing alumni sign-up usn=${usn} tenantId=${tenantId ?? "context"}`);
      const account = await this.users.completeAlumni(this.campusId(tenantId), usn, mobile, otp, password);
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.completeAlumni usn=${usn}`, "Could not complete alumni sign-up");
    }
  }

  async changePassword(userId: string, password: string): Promise<void> {
    try {
      this.logger.debug(`User ${userId} is changing their password`);
      await this.users.changePassword(userId, password);
    } catch (error) {
      rethrowServiceError(error, this.logger, `AuthService.changePassword userId=${userId}`, "Could not change your password");
    }
  }

  async loginWithGoogle(body: GoogleLoginReqDto): Promise<LoginResDto> {
    try {
      this.logger.debug(
        `Google login attempt tenantId=${body.tenantId ?? "default"} body=${JSON.stringify(redactSecrets(body))}`,
      );
      const oauth = this.config.get<OAuthProviderConfig>(AUTH_CONFIG_KEYS.OAUTH);
      const identity = await verifyGoogleIdToken(body.idToken, oauth?.google, this.logger);
      const account = await this.users.authenticateWithGoogle(identity.email);
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(error, this.logger, "AuthService.loginWithGoogle", "Could not sign you in with Google");
    }
  }

  async loginWithApple(body: AppleLoginReqDto): Promise<AppleLoginResDto> {
    try {
      this.logger.debug(
        `Apple login attempt tenantId=${body.tenantId ?? "default"} body=${JSON.stringify(redactSecrets(body))}`,
      );
      const oauth = this.config.get<OAuthProviderConfig>(AUTH_CONFIG_KEYS.OAUTH);
      const identity = await verifyAppleIdentityToken(body.identityToken, oauth?.apple, this.logger);
      const tenantId = this.campusId(body.tenantId);
      const result = await this.users.authenticateWithApple(
        tenantId,
        identity.sub,
        identity.email ?? body.email ?? null,
        Boolean(identity.email && identity.emailVerified),
      );
      if (result.linked) {
        return {
          linked: true,
          session: this.issue(result.account),
          linkToken: null,
        };
      }
      return {
        linked: false,
        session: null,
        linkToken: result.linkToken,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, "AuthService.loginWithApple", "Could not sign you in with Apple");
    }
  }

  async requestAppleLinkOtp(body: AppleLinkRequestOtpReqDto): Promise<OtpSentResDto> {
    try {
      this.logger.debug(`Apple college email link OTP requested body=${JSON.stringify(redactSecrets(body))}`);
      return await this.users.requestAppleLinkOtp(body.linkToken, body.collegeEmail);
    } catch (error) {
      rethrowServiceError(error, this.logger, "AuthService.requestAppleLinkOtp", "Could not send the verification code");
    }
  }

  async verifyAppleLink(body: AppleLinkVerifyReqDto): Promise<LoginResDto> {
    try {
      this.logger.debug(`Completing Apple college email link body=${JSON.stringify(redactSecrets(body))}`);
      const account = await this.users.completeAppleLink(body.linkToken, body.collegeEmail, body.otp);
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(error, this.logger, "AuthService.verifyAppleLink", "Could not link your Apple account");
    }
  }

  private issue(account: SessionAccount): LoginResDto {
    const token = this.jwtService.sign({
      sub: account.id,
      email: account.email,
      roles: [account.role],
      tenantId: account.tenantId,
      hostelite: account.hostelite,
    });
    this.tenantContext.setTenantId(account.tenantId);
    return {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      role: account.mobileRole,
      token,
      tenantId: account.tenantId,
      campusName: this.campusName(account.tenantId),
      hostelite: account.hostelite,
      changePasswordRequired: account.changePasswordRequired,
      theme: account.theme || DEFAULT_THEME,
    };
  }

  private localLogin(body: LoginReqDto): LoginResDto {
    if (this.config.get<string>(AUTH_CONFIG_KEYS.NODE_ENV) === PRODUCTION_NODE_ENV) {
      throw new HttpException(AUTH_MESSAGES.INVALID_CREDENTIALS, HttpStatus.UNAUTHORIZED);
    }
    const email = this.required(AUTH_CONFIG_KEYS.LOCAL_LOGIN_EMAIL);
    const password = this.required(AUTH_CONFIG_KEYS.LOCAL_LOGIN_PASSWORD);
    const emailMatches = body.email.trim().toLowerCase() === email.toLowerCase();
    if (!emailMatches || body.password !== password) {
      throw new HttpException(AUTH_MESSAGES.INVALID_CREDENTIALS, HttpStatus.UNAUTHORIZED);
    }
    const tenantId = body.tenantId?.trim() || this.required(AUTH_CONFIG_KEYS.DEFAULT_TENANT_ID);
    const role = this.localRole(this.required(AUTH_CONFIG_KEYS.LOCAL_LOGIN_ROLE));
    const token = this.jwtService.sign({
      sub: this.required(AUTH_CONFIG_KEYS.LOCAL_LOGIN_USER_ID),
      email,
      roles: [LOCAL_JWT_ROLE[role]],
      tenantId,
      hostelite: false,
    });
    return {
      id: this.required(AUTH_CONFIG_KEYS.LOCAL_LOGIN_USER_ID),
      email,
      fullName: this.required(AUTH_CONFIG_KEYS.LOCAL_LOGIN_FULL_NAME),
      role,
      token,
      tenantId,
      campusName: this.campusName(tenantId),
      hostelite: false,
      changePasswordRequired: false,
      theme: DEFAULT_THEME,
    };
  }

  private campusId(explicit?: string): string {
    const fromBody = explicit?.trim();
    if (fromBody) {
      return fromBody;
    }
    try {
      return this.tenantContext.getTenantId();
    } catch {
      this.logger.debug("No campus on the request or token; using DEFAULT_TENANT_ID for this public auth flow");
      return this.required(AUTH_CONFIG_KEYS.DEFAULT_TENANT_ID);
    }
  }

  private campusName(tenantId: string): string {
    const defaultTenant = this.config.get<string>(AUTH_CONFIG_KEYS.DEFAULT_TENANT_ID)?.trim();
    const configuredName = this.config.get<string>(AUTH_CONFIG_KEYS.DEFAULT_CAMPUS_NAME)?.trim();
    if (configuredName && (!defaultTenant || tenantId === defaultTenant)) {
      return configuredName;
    }
    return tenantId;
  }

  private localRole(raw: string): LocalRole {
    const value = raw.trim().toLowerCase();
    if (LOCAL_ADMIN_ROLE_ALIASES.includes(value)) {
      return LOCAL_SUPERADMIN_ROLE;
    }
    const localRole = LOCAL_ROLES.find((role) => role === value);
    if (localRole) {
      return localRole;
    }
    throw new HttpException(AUTH_MESSAGES.UNSUPPORTED_LOCAL_ROLE, HttpStatus.UNAUTHORIZED);
  }

  private required(key: string): string {
    const value = this.config.get<string>(key)?.trim();
    if (!value) {
      throw new HttpException(`${key} is not configured`, HttpStatus.UNAUTHORIZED);
    }
    return value;
  }
}
