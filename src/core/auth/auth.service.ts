import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { rethrowServiceError } from "../common/http/service-error";
import { TenantContextService } from "../tenant/tenant-context.service";
import { ActivationTokenResDto } from "src/modules/user/dto/response/activation-token.res.dto";
import { DirectoryResDto } from "src/modules/user/dto/response/directory.res.dto";
import { OtpSentResDto } from "src/modules/user/dto/response/otp-sent.res.dto";
import { SessionAccount } from "src/modules/user/dto/response/session-account";
import { UserService } from "src/modules/user/service/user.service";
import { LOCAL_JWT_ROLE } from "./constants/auth.constants";
import { LoginReqDto } from "./dto/login.req.dto";
import { LoginResDto } from "./dto/login.res.dto";
import { ResetTokenResDto } from "./dto/reset-token.res.dto";
import type { LocalRole } from "./types/auth.types";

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
      this.logger.debug(`login email=${body.email.trim().toLowerCase()}`);
      const lookup = await this.users.authenticate(body.email, body.password);
      if (lookup.kind === "ok") {
        return this.issue(lookup.account);
      }
      if (lookup.kind === "pending") {
        throw new HttpException(
          "This college account is not ready. Ask the campus admin",
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (lookup.kind === "awaiting-approval") {
        throw new HttpException("Waiting for admin approval", HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "needs-mobile") {
        throw new HttpException(
          "Submit your USN and mobile number for admin verification",
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (lookup.kind === "needs-otp") {
        throw new HttpException(
          "Verify the code sent to your mobile, then set a password",
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (lookup.kind === "use-usn") {
        throw new HttpException(
          "Alumni sign in with USN, not the college email",
          HttpStatus.UNAUTHORIZED,
        );
      }
      if (lookup.kind === "disabled") {
        throw new HttpException("This account is disabled", HttpStatus.UNAUTHORIZED);
      }
      if (lookup.kind === "invalid") {
        throw new HttpException("Invalid email or password", HttpStatus.UNAUTHORIZED);
      }
      return this.localLogin(body);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `AuthService.login email=${body.email.trim().toLowerCase()}`,
        "Could not sign you in",
      );
    }
  }

  requestActivation(email: string): Promise<OtpSentResDto> {
    return this.users.requestActivation(email);
  }

  verifyActivation(email: string, otp: string): Promise<ActivationTokenResDto> {
    return this.users.verifyActivation(email, otp);
  }

  async completeActivation(activationToken: string, password: string): Promise<LoginResDto> {
    try {
      this.logger.debug("completeActivation");
      const account = await this.users.completeActivation(activationToken, password);
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        "AuthService.completeActivation",
        "Could not activate your account",
      );
    }
  }

  requestPasswordReset(email: string): Promise<OtpSentResDto> {
    return this.users.requestPasswordReset(email);
  }

  async verifyPasswordReset(email: string, otp: string): Promise<ResetTokenResDto> {
    try {
      this.logger.debug(`verifyPasswordReset email=${email.trim().toLowerCase()}`);
      return await this.users.verifyPasswordReset(email, otp);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `AuthService.verifyPasswordReset email=${email.trim().toLowerCase()}`,
        "Could not verify the reset code",
      );
    }
  }

  async completePasswordReset(resetToken: string, password: string): Promise<LoginResDto> {
    try {
      this.logger.debug("completePasswordReset");
      const account = await this.users.completePasswordReset(resetToken, password);
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        "AuthService.completePasswordReset",
        "Could not reset your password",
      );
    }
  }

  claimAlumni(usn: string, mobile: string, tenantId?: string): Promise<DirectoryResDto> {
    return this.users.claimAlumni(this.campusId(tenantId), usn, mobile);
  }

  requestAlumniOtp(usn: string, mobile: string, tenantId?: string): Promise<OtpSentResDto> {
    return this.users.requestAlumniOtp(this.campusId(tenantId), usn, mobile);
  }

  async completeAlumni(
    usn: string,
    mobile: string,
    otp: string,
    password: string,
    tenantId?: string,
  ): Promise<LoginResDto> {
    try {
      this.logger.debug(`completeAlumni usn=${usn.trim().toUpperCase()}`);
      const account = await this.users.completeAlumni(
        this.campusId(tenantId),
        usn,
        mobile,
        otp,
        password,
      );
      return this.issue(account);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `AuthService.completeAlumni usn=${usn.trim().toUpperCase()}`,
        "Could not complete alumni sign-in",
      );
    }
  }

  changePassword(userId: string, password: string): Promise<void> {
    return this.users.changePassword(userId, password);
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
      theme: account.theme || "dark",
    };
  }

  private localLogin(body: LoginReqDto): LoginResDto {
    if (this.config.get<string>("NODE_ENV") === "production") {
      throw new HttpException("Invalid email or password", HttpStatus.UNAUTHORIZED);
    }
    const email = this.required("LOCAL_LOGIN_EMAIL");
    const password = this.required("LOCAL_LOGIN_PASSWORD");
    const emailMatches = body.email.trim().toLowerCase() === email.toLowerCase();
    if (!emailMatches || body.password !== password) {
      throw new HttpException("Invalid email or password", HttpStatus.UNAUTHORIZED);
    }
    const tenantId = body.tenantId?.trim() || this.required("DEFAULT_TENANT_ID");
    const role = this.localRole(this.required("LOCAL_LOGIN_ROLE"));
    const token = this.jwtService.sign({
      sub: this.required("LOCAL_LOGIN_USER_ID"),
      email,
      roles: [LOCAL_JWT_ROLE[role]],
      tenantId,
      hostelite: false,
    });
    return {
      id: this.required("LOCAL_LOGIN_USER_ID"),
      email,
      fullName: this.required("LOCAL_LOGIN_FULL_NAME"),
      role,
      token,
      tenantId,
      campusName: this.campusName(tenantId),
      hostelite: false,
      changePasswordRequired: false,
      theme: "dark",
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
      return this.required("DEFAULT_TENANT_ID");
    }
  }

  private campusName(tenantId: string): string {
    const defaultTenant = this.config.get<string>("DEFAULT_TENANT_ID")?.trim();
    const configuredName = this.config.get<string>("DEFAULT_CAMPUS_NAME")?.trim();
    if (configuredName && (!defaultTenant || tenantId === defaultTenant)) {
      return configuredName;
    }
    return tenantId;
  }

  private localRole(raw: string): LocalRole {
    const value = raw.trim().toLowerCase();
    if (value === "campus_admin" || value === "super_admin" || value === "admin") {
      return "superadmin";
    }
    if (
      value === "student" ||
      value === "faculty" ||
      value === "warden" ||
      value === "alumni" ||
      value === "superadmin"
    ) {
      return value;
    }
    throw new HttpException("LOCAL_LOGIN_ROLE is not a supported role", HttpStatus.UNAUTHORIZED);
  }

  private required(key: string): string {
    const value = this.config.get<string>(key)?.trim();
    if (!value) {
      throw new HttpException(`${key} is not configured`, HttpStatus.UNAUTHORIZED);
    }
    return value;
  }
}
