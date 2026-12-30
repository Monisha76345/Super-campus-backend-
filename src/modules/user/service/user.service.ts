import { randomBytes } from "crypto";
import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService, ConfigType } from "@nestjs/config";
import tenantConfig from "src/config/tenant.config";
import { hashPassword, verifyPassword } from "src/core/auth/utils/password.util";
import { USER_REVOKED_TTL_SECONDS } from "src/core/common/constants/session-revocation.constants";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { buildRevokedUserCacheKey } from "src/core/common/http/session-revocation.helper";
import { MailService } from "src/core/mail/mail.service";
import { OtpService } from "src/core/redis/otp.service";
import { RedisService } from "src/core/redis/redis.service";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { getAuditContext } from "src/core/audit/audit-context";
import {
  DEFAULT_IMPORT_FILE_NAME,
  DIRECTORY_EXCEL_TEMPLATE_FILENAME,
  DIRECTORY_FILE_EXTENSIONS,
  EXCEL_FILE_EXTENSIONS,
  IMPORT_ERROR_DETAILS_LIMIT,
} from "../constants/directory-import.constants";
import {
  ACCOUNT_DELETION_GRACE_DAYS,
  ACCOUNT_DELETION_OTHER_REASON,
  ACCOUNT_DELETION_REASONS,
  ACTIVATION_OTP_PREFIX,
  ALL_TENANTS_ID,
  ALUMNI_OTP_PREFIX,
  APPLE_LINK_OTP_PREFIX,
  DEFAULT_DISPLAY_NAME,
  DELETION_REASON_DETAIL_MAX_LENGTH,
  FALLBACK_TENANT_ID,
  GLOBAL_NAMESPACE,
  MIN_COLLEGE_PASSWORD_LENGTH,
  MS_PER_DAY,
  PASSWORD_RESET_OTP_PREFIX,
  PRODUCTION_ENV,
  SOCIAL_PASSWORD_PLACEHOLDER_BYTES,
  THEME_OPTIONS,
  USER_MESSAGES,
} from "../constants/user.constants";
import { CampusDirectory } from "../entity/campus-directory.model";
import { AccountStatus } from "../entity/enums/account-status.enum";
import { DirectoryRole } from "../entity/enums/directory-role.enum";
import { DirectoryStatus } from "../entity/enums/directory-status.enum";
import { ImportBatchStatus } from "../entity/enums/import-batch-status.enum";
import { UserAccount } from "../entity/user.model";
import { ActivationTokenResDto } from "../dto/response/activation-token.res.dto";
import { DirectoryResDto } from "../dto/response/directory.res.dto";
import { ImportBatchResDto, ImportRowErrorResDto } from "../dto/response/import-batch.res.dto";
import { OtpSentResDto } from "../dto/response/otp-sent.res.dto";
import { ThemeResDto } from "../dto/response/theme.res.dto";
import { DeleteAccountReqDto } from "../dto/request/delete-account.req.dto";
import { DeleteAccountResDto } from "../dto/response/delete-account.res.dto";
import { allowedCollegeEmailDomains, collegeEmailDomain, isCollegeEmail } from "../helpers/college-email.helper";
import { parseDirectoryCsv } from "../helpers/directory-csv.helper";
import { buildDirectoryExcelTemplate, directoryExcelMimeType, parseDirectoryExcel } from "../helpers/directory-excel.helper";
import { hasFileExtension, isDirectoryUnchanged } from "../helpers/directory-row.helper";
import { normalizeMobile, toE164Mobile } from "../helpers/mobile.helper";
import { joinFullName } from "../helpers/profile.helper";
import { UserMapper } from "../mapper/user.mapper";
import { NotificationService } from "src/modules/notification/service/notification.service";
import type { DirectoryCsvRow } from "../types/directory-import.types";
import type {
  AccountDeletionReason,
  AppleAuthResult,
  DirectoryTemplateFile,
  FoodCustomerContact,
  ImportRowOutcome,
  ImportRowResult,
  LocatedDirectory,
  LoginLookup,
  PasswordResetToken,
  SessionAccount,
  SocialActivationOptions,
  StudentOutpassInfo,
  TenantNamespacesConfig,
  UserTransaction,
} from "../types/user.types";
import { UserDataService } from "./user-data.service";
import { PaginatedResult } from "src/core/common/types/pagination.types";

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    private readonly data: UserDataService,
    private readonly otp: OtpService,
    private readonly redis: RedisService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    @Inject(tenantConfig.KEY) private readonly tenant: ConfigType<typeof tenantConfig>,
    private readonly tenantContext: TenantContextService,
    @Inject(forwardRef(() => NotificationService)) private readonly notifications: NotificationService,
  ) {}

  async buildImportTemplate(): Promise<DirectoryTemplateFile> {
    try {
      this.logger.debug("Building the directory import Excel template");
      const buffer = await buildDirectoryExcelTemplate();
      return { buffer, fileName: DIRECTORY_EXCEL_TEMPLATE_FILENAME, mimeType: directoryExcelMimeType() };
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.buildImportTemplate", "Could not build the directory template");
    }
  }

  async importDirectory(
    actorId: string,
    fileName: string | undefined,
    contents: Buffer | undefined,
  ): Promise<ImportBatchResDto> {
    try {
      this.logger.debug(
        `User ${actorId} is importing directory file "${fileName ?? ""}" (${contents?.length ?? 0} bytes)`,
      );
      if (!contents?.length) {
        throw new HttpException("A directory file is required", HttpStatus.BAD_REQUEST);
      }
      const lowerName = (fileName || "").toLowerCase();
      if (lowerName && !hasFileExtension(lowerName, DIRECTORY_FILE_EXTENSIONS)) {
        throw new HttpException("Upload the Excel template (.xlsx) or a CSV file", HttpStatus.BAD_REQUEST);
      }
      const namespace = this.tenantContext.getTenantId();
      const domain = collegeEmailDomain(this.config, namespace);
      const parsed = hasFileExtension(lowerName, EXCEL_FILE_EXTENSIONS)
        ? await parseDirectoryExcel(contents, domain)
        : parseDirectoryCsv(contents.toString("utf8"), domain);
      const batch = UserMapper.toNewImportBatch(
        actorId,
        fileName || DEFAULT_IMPORT_FILE_NAME,
        parsed.rows.length + parsed.errors.length,
        parsed.errors.length,
      );
      await this.data.saveBatch(namespace, batch);

      const errors: ImportRowErrorResDto[] = [...parsed.errors];
      const seenUsn = new Set<string>();
      const seenEmail = new Set<string>();
      let created = 0;
      let updated = 0;
      let skipped = 0;

      // Each row runs in its own transaction so one bad row does not roll back the rest of the file.
      for (const row of parsed.rows) {
        if (seenUsn.has(row.usn) || seenEmail.has(row.collegeEmail)) {
          errors.push({ row: row.rowNumber, message: "Duplicate USN or college email in the file" });
          continue;
        }
        seenUsn.add(row.usn);
        seenEmail.add(row.collegeEmail);
        try {
          const outcome = await this.applyRow(namespace, actorId, row);
          if (outcome === "created") {
            created += 1;
          } else if (outcome === "updated") {
            updated += 1;
          } else {
            skipped += 1;
          }
        } catch (error) {
          if (error instanceof HttpException && error.getStatus() !== HttpStatus.INTERNAL_SERVER_ERROR) {
            errors.push({ row: row.rowNumber, message: error.message });
            continue;
          }
          this.logger.error(`Import row ${row.rowNumber} failed for ${namespace}`, error instanceof Error ? error.stack : undefined);
          errors.push({ row: row.rowNumber, message: USER_MESSAGES.IMPORT_ROW_FAILED });
        }
      }

      const reportedErrors = errors.slice(0, IMPORT_ERROR_DETAILS_LIMIT);
      batch.createdCount = created;
      batch.updatedCount = updated;
      batch.skippedCount = skipped;
      batch.errorCount = errors.length;
      batch.errorDetails = JSON.stringify(reportedErrors);
      batch.status = ImportBatchStatus.DONE;
      batch.updatedBy = actorId;
      await this.data.saveBatch(namespace, batch);
      this.logger.log(
        `Directory import ${batch.id} on ${namespace}: created=${created} updated=${updated} skipped=${skipped} errors=${errors.length}`,
      );
      return UserMapper.toImportBatch(batch, reportedErrors);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.importDirectory actorId=${actorId}`, "Could not import the directory");
    }
  }

  async setHostelite(actorId: string, usn: string, isHostelite: boolean): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`User ${actorId} is setting hostelite=${isHostelite} for USN ${usn}`);
      const namespace = this.tenantContext.getTenantId();
      const directory = await this.requireDirectory(namespace, usn);
      if (directory.role !== DirectoryRole.STUDENT) {
        throw new HttpException("Hostelite applies only to students", HttpStatus.BAD_REQUEST);
      }
      if (directory.status === DirectoryStatus.DISABLED) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.BAD_REQUEST);
      }
      directory.isHostelite = isHostelite;
      directory.updatedBy = actorId;
      const saved = await this.data.saveDirectory(namespace, directory);
      return UserMapper.toDirectory(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.setHostelite actorId=${actorId} usn=${usn}`, "Could not update the hostelite status");
    }
  }

  async getDirectoryByUsn(usn: string): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`Loading directory record for USN ${usn}`);
      const namespace = this.tenantContext.getTenantId();
      const directory = await this.requireDirectory(namespace, usn);
      return UserMapper.toDirectory(directory);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.getDirectoryByUsn usn=${usn}`, "Could not load the directory record");
    }
  }

  async setParentPhone(actorId: string, usn: string, parentPhoneRaw: string): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`User ${actorId} is updating the parent phone for USN ${usn}`);
      const namespace = this.tenantContext.getTenantId();
      const directory = await this.requireDirectory(namespace, usn);
      if (directory.role !== DirectoryRole.STUDENT) {
        throw new HttpException("Parent phone applies only to students", HttpStatus.BAD_REQUEST);
      }
      if (directory.status === DirectoryStatus.DISABLED) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.BAD_REQUEST);
      }
      const normalized = normalizeMobile(parentPhoneRaw);
      if (!normalized) {
        throw new HttpException("Enter a valid parent phone number", HttpStatus.BAD_REQUEST);
      }
      directory.parentPhone = normalized;
      directory.updatedBy = actorId;
      const saved = await this.data.saveDirectory(namespace, directory);
      this.logger.log(`Updated parent phone for ${saved.usn} on ${namespace}`);
      return UserMapper.toDirectory(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.setParentPhone actorId=${actorId} usn=${usn}`, "Could not update the parent phone");
    }
  }

  async convertToAlumni(actorId: string, usn: string): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`User ${actorId} is converting USN ${usn} to alumni`);
      const namespace = this.tenantContext.getTenantId();
      const directory = await this.requireDirectory(namespace, usn);
      if (directory.role !== DirectoryRole.STUDENT) {
        throw new HttpException("Only a student record can be converted to alumni", HttpStatus.BAD_REQUEST);
      }
      directory.role = DirectoryRole.ALUMNI;
      directory.isHostelite = false;
      directory.status = DirectoryStatus.PENDING;
      directory.mobile = null;
      directory.parentPhone = null;
      directory.updatedBy = actorId;
      const saved = await this.data.saveDirectory(namespace, directory);
      await this.disableCollegeLogin(namespace, saved, actorId);
      this.logger.log(`Converted ${saved.usn} to alumni on ${namespace}`);
      return UserMapper.toDirectory(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.convertToAlumni actorId=${actorId} usn=${usn}`, "Could not convert the student to alumni");
    }
  }

  private fallbackTenantId(): string {
    return this.tenant.defaultTenantId || FALLBACK_TENANT_ID;
  }

  private resolveNamespace(): string {
    try {
      const ns = this.tenantContext.getTenantId();
      if (!ns || ns === ALL_TENANTS_ID) {
        return this.fallbackTenantId();
      }
      return ns;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      this.logger.debug(`No campus on the request; using the default campus: ${message}`);
      return this.fallbackTenantId();
    }
  }

  async listPendingAlumni(actorId: string, query: PaginationQueryDto): Promise<PaginatedResult<DirectoryResDto>> {
    try {
      this.logger.debug(`User ${actorId} is listing pending alumni: ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.resolveNamespace();
      const [rows, total] = await this.data.findPendingAlumni(namespace, toPageWindow(query));
      return paginated(
        rows.map((row) => UserMapper.toDirectory(row)),
        { page: query.page, limit: query.limit, total },
      );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.listPendingAlumni actorId=${actorId} page=${query.page} limit=${query.limit}`,
        "Could not load pending alumni",
      );
    }
  }

  async claimAlumni(tenantId: string, usn: string, mobile: string): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`Alumni ${usn} is claiming access on ${tenantId}`);
      const targetTenant = !tenantId || tenantId === ALL_TENANTS_ID ? this.fallbackTenantId() : tenantId;
      const directory = await this.requireDirectory(targetTenant, usn);
      if (directory.role !== DirectoryRole.ALUMNI) {
        throw new HttpException(USER_MESSAGES.NOT_ALUMNI_CONTACT_ADMIN, HttpStatus.BAD_REQUEST);
      }
      if (directory.status === DirectoryStatus.DISABLED) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.BAD_REQUEST);
      }
      const normalized = normalizeMobile(mobile);
      if (!normalized) {
        throw new HttpException(USER_MESSAGES.INVALID_MOBILE, HttpStatus.BAD_REQUEST);
      }
      if (directory.status === DirectoryStatus.ACTIVE && directory.mobile === normalized) {
        throw new HttpException("This alumni account is already approved. Sign in with your USN", HttpStatus.BAD_REQUEST);
      }
      directory.mobile = normalized;
      directory.status = DirectoryStatus.PENDING;
      directory.updatedBy = directory.usn;
      const saved = await this.data.saveDirectory(targetTenant, directory);
      this.logger.log(`Alumni claim saved for ${saved.usn} on ${targetTenant}`);
      return UserMapper.toDirectory(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.claimAlumni tenantId=${tenantId} usn=${usn}`, "Could not submit the alumni claim");
    }
  }

  async approveAlumni(actorId: string, usn: string): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`User ${actorId} is approving alumni ${usn}`);
      const namespace = this.resolveNamespace();
      const directory = await this.requireDirectory(namespace, usn);
      if (directory.role !== DirectoryRole.ALUMNI) {
        throw new HttpException(USER_MESSAGES.NOT_ALUMNI, HttpStatus.BAD_REQUEST);
      }
      if (!directory.mobile) {
        throw new HttpException("This alumni record has no mobile number yet", HttpStatus.BAD_REQUEST);
      }
      directory.status = DirectoryStatus.ACTIVE;
      directory.updatedBy = actorId;
      const saved = await this.data.saveDirectory(namespace, directory);
      await this.upsertGlobalLogin(namespace, saved.id, saved.usn);
      this.logger.log(`Approved alumni ${saved.usn} on ${namespace}`);
      return UserMapper.toDirectory(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.approveAlumni actorId=${actorId} usn=${usn}`, "Could not approve the alumni");
    }
  }

  async rejectAlumni(actorId: string, usn: string): Promise<DirectoryResDto> {
    try {
      this.logger.debug(`User ${actorId} is rejecting alumni ${usn}`);
      const namespace = this.resolveNamespace();
      const directory = await this.requireDirectory(namespace, usn);
      if (directory.role !== DirectoryRole.ALUMNI) {
        throw new HttpException(USER_MESSAGES.NOT_ALUMNI, HttpStatus.BAD_REQUEST);
      }
      directory.mobile = null;
      directory.status = DirectoryStatus.PENDING;
      directory.updatedBy = actorId;
      const saved = await this.data.saveDirectory(namespace, directory);
      await this.removeGlobalLogin(namespace, saved.id);
      return UserMapper.toDirectory(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.rejectAlumni actorId=${actorId} usn=${usn}`, "Could not reject the alumni claim");
    }
  }

  async requestActivation(email: string): Promise<OtpSentResDto> {
    try {
      this.logger.debug(`Activation code requested for ${email}`);
      const loginId = email.trim().toLowerCase();
      const located = await this.locate(loginId);
      if (!located) {
        throw new HttpException("This college email is not on the campus list", HttpStatus.NOT_FOUND);
      }
      const { directory } = located;
      if (directory.status === DirectoryStatus.DISABLED) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.BAD_REQUEST);
      }
      if (directory.role === DirectoryRole.ALUMNI && directory.status === DirectoryStatus.GRADUATED) {
        throw new HttpException("Verify alumni access with your USN and personal email", HttpStatus.BAD_REQUEST);
      }
      if (directory.userId && directory.status === DirectoryStatus.ACTIVE) {
        throw new HttpException(USER_MESSAGES.ALREADY_ACTIVE, HttpStatus.BAD_REQUEST);
      }
      if (directory.status !== DirectoryStatus.PENDING) {
        throw new HttpException("This account cannot be activated", HttpStatus.BAD_REQUEST);
      }
      const code = await this.otp.issue(`${ACTIVATION_OTP_PREFIX}:${loginId}`);
      const targetEmail = directory.collegeEmail || directory.personalEmail || loginId;
      const debugOtp = await this.deliver(targetEmail, code);
      return { destination: targetEmail, debugOtp };
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.requestActivation", "Could not send the activation code");
    }
  }

  async verifyActivation(email: string, otp: string): Promise<ActivationTokenResDto> {
    try {
      this.logger.debug(`Verifying activation code for ${email}`);
      const loginId = email.trim().toLowerCase();
      const located = await this.locate(loginId);
      if (!located || located.directory.status !== DirectoryStatus.PENDING) {
        throw new HttpException(USER_MESSAGES.INVALID_CODE, HttpStatus.UNAUTHORIZED);
      }
      const valid = await this.otp.check(`${ACTIVATION_OTP_PREFIX}:${loginId}`, otp.trim());
      if (!valid) {
        throw new HttpException(USER_MESSAGES.INVALID_CODE, HttpStatus.UNAUTHORIZED);
      }
      const activationToken = await this.otp.saveActivation({
        tenantId: located.tenantId,
        directoryId: located.directory.id,
        email: loginId,
      });
      return { activationToken };
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.verifyActivation", "Could not verify the activation code");
    }
  }

  async completeActivation(activationToken: string, password: string): Promise<SessionAccount> {
    try {
      this.logger.debug("Completing account activation");
      const claim = await this.otp.takeActivation(activationToken.trim());
      if (!claim) {
        throw new HttpException(USER_MESSAGES.ACTIVATION_EXPIRED, HttpStatus.UNAUTHORIZED);
      }
      const account = await this.data.transaction(claim.tenantId, async (tx) => {
        const directory = await tx.findDirectoryById(claim.directoryId);
        if (!directory || directory.collegeEmail !== claim.email || directory.status !== DirectoryStatus.PENDING) {
          throw new HttpException(USER_MESSAGES.ACTIVATION_EXPIRED, HttpStatus.UNAUTHORIZED);
        }
        if (directory.userId) {
          throw new HttpException(USER_MESSAGES.ALREADY_ACTIVE, HttpStatus.BAD_REQUEST);
        }
        const user = UserMapper.toNewUserAccount(directory.id);
        user.loginId = directory.collegeEmail;
        user.passwordHash = await hashPassword(password);
        user.status = AccountStatus.ACTIVE;
        user.changePasswordRequired = false;
        user.lastLoggedIn = new Date();
        await tx.saveUser(user);
        directory.userId = user.id;
        directory.status = DirectoryStatus.ACTIVE;
        directory.updatedBy = user.id;
        await tx.saveDirectory(directory);
        return UserMapper.toSession(claim.tenantId, directory, user);
      });
      this.logger.log(`Activated ${account.email} on ${claim.tenantId}`);
      return account;
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.completeActivation", "Could not activate the account");
    }
  }

  async requestPasswordReset(email: string): Promise<OtpSentResDto> {
    try {
      this.logger.debug(`Password reset code requested for ${email}`);
      const loginId = email.trim().toLowerCase();
      const located = await this.locate(loginId);
      if (!located) {
        throw new HttpException("This college email is not registered on the campus list", HttpStatus.NOT_FOUND);
      }
      const { directory } = located;
      if (directory.status === DirectoryStatus.DISABLED) {
        throw new HttpException("This account is disabled. Contact your campus administrator", HttpStatus.BAD_REQUEST);
      }
      if (!directory.userId || directory.status === DirectoryStatus.PENDING) {
        throw new HttpException(
          "This account has not been activated yet. Please activate your account first",
          HttpStatus.BAD_REQUEST,
        );
      }
      const code = await this.otp.issue(`${PASSWORD_RESET_OTP_PREFIX}:${loginId}`);
      const debugOtp = await this.deliver(loginId, code);
      return { destination: loginId, debugOtp };
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.requestPasswordReset", "Could not send the password reset code");
    }
  }

  async verifyPasswordReset(email: string, otp: string): Promise<PasswordResetToken> {
    try {
      this.logger.debug(`Verifying password reset code for ${email}`);
      const loginId = email.trim().toLowerCase();
      const located = await this.locate(loginId);
      if (!located || !located.directory.userId) {
        throw new HttpException(USER_MESSAGES.INVALID_CODE, HttpStatus.UNAUTHORIZED);
      }
      const valid = await this.otp.check(`${PASSWORD_RESET_OTP_PREFIX}:${loginId}`, otp.trim());
      if (!valid) {
        throw new HttpException(USER_MESSAGES.INVALID_CODE, HttpStatus.UNAUTHORIZED);
      }
      const resetToken = await this.otp.savePasswordReset({
        tenantId: located.tenantId,
        userId: located.directory.userId,
        directoryId: located.directory.id,
        email: loginId,
      });
      return { resetToken };
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.verifyPasswordReset", "Could not verify the password reset code");
    }
  }

  async completePasswordReset(resetToken: string, password: string): Promise<SessionAccount> {
    try {
      this.logger.debug("Completing password reset");
      const claim = await this.otp.takePasswordReset(resetToken.trim());
      if (!claim) {
        throw new HttpException(USER_MESSAGES.PASSWORD_RESET_EXPIRED, HttpStatus.UNAUTHORIZED);
      }
      const account = await this.data.transaction(claim.tenantId, async (tx) => {
        const directory = await tx.findDirectoryById(claim.directoryId);
        if (!directory || directory.collegeEmail !== claim.email) {
          throw new HttpException(USER_MESSAGES.PASSWORD_RESET_EXPIRED, HttpStatus.UNAUTHORIZED);
        }
        const user = await tx.findUserById(claim.userId);
        if (!user) {
          throw new HttpException(USER_MESSAGES.USER_ACCOUNT_NOT_FOUND, HttpStatus.UNAUTHORIZED);
        }
        user.passwordHash = await hashPassword(password);
        user.changePasswordRequired = false;
        user.updatedBy = user.id;
        user.lastLoggedIn = new Date();
        await tx.saveUser(user);
        return UserMapper.toSession(claim.tenantId, directory, user);
      });
      this.logger.log(`Password reset completed for ${account.email} on ${claim.tenantId}`);
      return account;
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.completePasswordReset", "Could not reset the password");
    }
  }

  async requestAlumniOtp(tenantId: string, usn: string, mobile: string): Promise<OtpSentResDto> {
    try {
      this.logger.debug(`Alumni code requested for ${usn} on ${tenantId}`);
      const directory = await this.requireApprovedAlumni(tenantId, usn, mobile);
      const code = await this.otp.issue(`${ALUMNI_OTP_PREFIX}:${tenantId}:${directory.usn}`);
      const debugOtp = this.debugCode(code);
      return { destination: directory.mobile ?? mobile, debugOtp };
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.requestAlumniOtp tenantId=${tenantId} usn=${usn}`, "Could not send the alumni code");
    }
  }

  async completeAlumni(
    tenantId: string,
    usn: string,
    mobile: string,
    otp: string,
    password: string,
  ): Promise<SessionAccount> {
    try {
      this.logger.debug(`Completing alumni sign-up for ${usn} on ${tenantId}`);
      const directory = await this.requireApprovedAlumni(tenantId, usn, mobile);
      const valid = await this.otp.check(`${ALUMNI_OTP_PREFIX}:${tenantId}:${directory.usn}`, otp.trim());
      if (!valid) {
        throw new HttpException(USER_MESSAGES.INVALID_CODE, HttpStatus.UNAUTHORIZED);
      }
      await this.assertLoginAvailable(tenantId, directory.id, directory.usn);
      const account = await this.data.transaction(tenantId, async (tx) => {
        const current = await tx.findDirectoryById(directory.id);
        if (!current || current.role !== DirectoryRole.ALUMNI || current.status !== DirectoryStatus.ACTIVE) {
          throw new HttpException("This alumni account is not approved yet", HttpStatus.BAD_REQUEST);
        }
        const user = (await tx.findUserByDirectoryId(current.id)) ?? UserMapper.toNewUserAccount(current.id);
        user.loginId = current.usn;
        user.passwordHash = await hashPassword(password);
        user.changePasswordRequired = false;
        user.lastLoggedIn = new Date();
        user.status = AccountStatus.ACTIVE;
        user.updatedBy = user.id;
        await tx.saveUser(user);
        current.userId = user.id;
        current.updatedBy = user.id;
        await tx.saveDirectory(current);
        return UserMapper.toSession(tenantId, current, user);
      });
      await this.upsertGlobalLogin(tenantId, directory.id, directory.usn);
      this.logger.log(`Alumni login ready for ${directory.usn} on ${tenantId}`);
      return account;
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.completeAlumni tenantId=${tenantId} usn=${usn}`, "Could not set up the alumni login");
    }
  }

  async authenticate(email: string, password: string): Promise<LoginLookup> {
    try {
      this.logger.debug(`Authenticating ${email}`);
      const trimmed = email.trim();
      const isEmail = trimmed.includes("@");
      const loginId = isEmail ? trimmed.toLowerCase() : trimmed.toUpperCase();
      const located = await this.locate(loginId);
      if (!located) {
        return { kind: "missing" };
      }
      const { tenantId, directory } = located;
      if (directory.status === DirectoryStatus.DISABLED) {
        return { kind: "disabled" };
      }
      if (isEmail && directory.role === DirectoryRole.ALUMNI) {
        return { kind: "use-usn" };
      }
      if (isEmail && !isCollegeEmail(loginId, allowedCollegeEmailDomains(this.config, tenantId))) {
        return { kind: "invalid" };
      }
      if (!isEmail && directory.role !== DirectoryRole.ALUMNI) {
        return { kind: "invalid" };
      }
      if (directory.role === DirectoryRole.ALUMNI) {
        if (directory.status !== DirectoryStatus.ACTIVE) {
          return directory.mobile ? { kind: "awaiting-approval" } : { kind: "needs-mobile" };
        }
        const user = await this.data.findUserByDirectoryId(tenantId, directory.id);
        if (!user || user.status !== AccountStatus.ACTIVE || user.loginId !== directory.usn) {
          return { kind: "needs-otp" };
        }
        return await this.acceptPassword(tenantId, directory, user, password, loginId);
      }
      const user = await this.data.findUserByDirectoryId(tenantId, directory.id);
      if (!user || directory.status === DirectoryStatus.PENDING) {
        return { kind: "pending" };
      }
      if (user.status === AccountStatus.DISABLED) {
        return { kind: "disabled" };
      }
      return await this.acceptPassword(tenantId, directory, user, password, loginId);
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.authenticate", "Could not sign you in");
    }
  }

  async authenticateWithGoogle(email: string): Promise<SessionAccount> {
    try {
      const loginId = email.trim().toLowerCase();
      this.logger.debug(`Authenticating campus user via Google loginId=${loginId}`);
      const located = await this.locate(loginId);
      if (!located) {
        throw new HttpException(USER_MESSAGES.DIRECTORY_EMAIL_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      const allowedDomains = allowedCollegeEmailDomains(this.config, located.tenantId);
      if (!isCollegeEmail(loginId, allowedDomains)) {
        throw new HttpException(USER_MESSAGES.SOCIAL_EMAIL_DOMAIN_RESTRICTED, HttpStatus.FORBIDDEN);
      }
      return await this.completeSocialLogin(located.tenantId, located.directory);
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.authenticateWithGoogle", "Could not sign you in with Google");
    }
  }

  async authenticateWithApple(
    tenantId: string,
    appleSub: string,
    email: string | null,
    emailVerified: boolean,
  ): Promise<AppleAuthResult> {
    try {
      this.logger.debug(`Authenticating campus user via Apple on ${tenantId}`);
      const existingByApple = await this.data.findUserByAppleSub(tenantId, appleSub);
      if (existingByApple) {
        if (existingByApple.status === AccountStatus.DISABLED) {
          throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
        }
        const directory = await this.data.findDirectoryById(tenantId, existingByApple.directoryId);
        if (!directory || directory.status === DirectoryStatus.DISABLED) {
          throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
        }
        existingByApple.lastLoggedIn = new Date();
        existingByApple.updatedBy = existingByApple.id;
        await this.data.saveUser(tenantId, existingByApple);
        await this.redis.del(buildRevokedUserCacheKey(tenantId, existingByApple.id));
        return { linked: true, account: UserMapper.toSession(tenantId, directory, existingByApple) };
      }

      if (email && emailVerified) {
        const cleanEmail = email.trim().toLowerCase();
        const located = await this.locate(cleanEmail);
        const resolvedTenant = located?.tenantId ?? tenantId;
        if (located && isCollegeEmail(cleanEmail, allowedCollegeEmailDomains(this.config, resolvedTenant))) {
          const account = await this.completeSocialLogin(located.tenantId, located.directory, { appleSub });
          return { linked: true, account };
        }
      }

      const linkToken = await this.otp.saveAppleLink({ tenantId, appleSub });
      return { linked: false, linkToken };
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.authenticateWithApple tenantId=${tenantId}`, "Could not sign you in with Apple");
    }
  }

  async requestAppleLinkOtp(linkToken: string, collegeEmail: string): Promise<OtpSentResDto> {
    try {
      const cleanToken = linkToken.trim();
      const cleanEmail = collegeEmail.trim().toLowerCase();
      this.logger.debug(`Apple college link OTP requested email=${cleanEmail}`);
      const claim = await this.otp.peekAppleLink(cleanToken);
      if (!claim) {
        throw new HttpException(USER_MESSAGES.APPLE_LINK_EXPIRED, HttpStatus.UNAUTHORIZED);
      }
      const located = await this.locate(cleanEmail);
      const targetTenant = located?.tenantId ?? claim.tenantId;
      if (!isCollegeEmail(cleanEmail, allowedCollegeEmailDomains(this.config, targetTenant))) {
        throw new HttpException(USER_MESSAGES.SOCIAL_EMAIL_DOMAIN_RESTRICTED, HttpStatus.FORBIDDEN);
      }
      if (!located) {
        throw new HttpException(USER_MESSAGES.DIRECTORY_EMAIL_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      const { directory } = located;
      if (directory.status === DirectoryStatus.DISABLED) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
      }
      if (directory.role === DirectoryRole.ALUMNI && directory.status !== DirectoryStatus.ACTIVE) {
        throw new HttpException(USER_MESSAGES.ALUMNI_NOT_APPROVED, HttpStatus.FORBIDDEN);
      }
      const appleOwner = await this.data.findUserByAppleSub(located.tenantId, claim.appleSub);
      if (appleOwner && appleOwner.directoryId !== directory.id) {
        throw new HttpException(USER_MESSAGES.APPLE_ALREADY_LINKED, HttpStatus.CONFLICT);
      }
      const existingUser = await this.data.findUserByDirectoryId(located.tenantId, directory.id);
      if (existingUser) {
        if (existingUser.status === AccountStatus.DISABLED) {
          throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
        }
        if (existingUser.appleSub && existingUser.appleSub !== claim.appleSub) {
          throw new HttpException(USER_MESSAGES.COLLEGE_ACCOUNT_ALREADY_HAS_APPLE, HttpStatus.CONFLICT);
        }
      }
      const code = await this.otp.issue(`${APPLE_LINK_OTP_PREFIX}:${cleanToken}:${cleanEmail}`);
      const debugOtp = await this.deliver(directory.collegeEmail, code);
      return { destination: directory.collegeEmail, debugOtp };
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.requestAppleLinkOtp", "Could not send the verification code");
    }
  }

  async completeAppleLink(linkToken: string, collegeEmail: string, otp: string): Promise<SessionAccount> {
    try {
      const cleanToken = linkToken.trim();
      const cleanEmail = collegeEmail.trim().toLowerCase();
      this.logger.debug(`Completing Apple college link email=${cleanEmail}`);
      const claim = await this.otp.peekAppleLink(cleanToken);
      if (!claim) {
        throw new HttpException(USER_MESSAGES.APPLE_LINK_EXPIRED, HttpStatus.UNAUTHORIZED);
      }
      const located = await this.locate(cleanEmail);
      const targetTenant = located?.tenantId ?? claim.tenantId;
      if (!isCollegeEmail(cleanEmail, allowedCollegeEmailDomains(this.config, targetTenant))) {
        throw new HttpException(USER_MESSAGES.SOCIAL_EMAIL_DOMAIN_RESTRICTED, HttpStatus.FORBIDDEN);
      }
      const valid = await this.otp.check(`${APPLE_LINK_OTP_PREFIX}:${cleanToken}:${cleanEmail}`, otp.trim());
      if (!valid) {
        throw new HttpException(USER_MESSAGES.INVALID_CODE, HttpStatus.UNAUTHORIZED);
      }
      if (!located) {
        throw new HttpException(USER_MESSAGES.DIRECTORY_EMAIL_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      const account = await this.completeSocialLogin(located.tenantId, located.directory, { appleSub: claim.appleSub });
      await this.otp.takeAppleLink(cleanToken);
      return account;
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.completeAppleLink", "Could not link your Apple account");
    }
  }

  private async completeSocialLogin(
    tenantId: string,
    directory: CampusDirectory,
    options?: SocialActivationOptions,
  ): Promise<SessionAccount> {
    try {
      this.logger.debug(`Completing social login directoryId=${directory.id} tenantId=${tenantId}`);
      if (directory.status === DirectoryStatus.DISABLED) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
      }
      if (directory.role === DirectoryRole.ALUMNI && directory.status !== DirectoryStatus.ACTIVE) {
        throw new HttpException(USER_MESSAGES.ALUMNI_NOT_APPROVED, HttpStatus.FORBIDDEN);
      }

      const account = await this.data.transaction(tenantId, async (tx) => {
        const current = await tx.findDirectoryById(directory.id);
        if (!current || current.status === DirectoryStatus.DISABLED) {
          throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
        }
        if (current.role === DirectoryRole.ALUMNI && current.status !== DirectoryStatus.ACTIVE) {
          throw new HttpException(USER_MESSAGES.ALUMNI_NOT_APPROVED, HttpStatus.FORBIDDEN);
        }

        const existingUser = await tx.findUserByDirectoryId(current.id);
        const appleSub = options?.appleSub ?? null;
        if (appleSub) {
          const appleOwner = await tx.findUserByAppleSub(appleSub);
          if (appleOwner && (!existingUser || appleOwner.id !== existingUser.id)) {
            throw new HttpException(USER_MESSAGES.APPLE_ALREADY_LINKED, HttpStatus.CONFLICT);
          }
          if (existingUser?.appleSub && existingUser.appleSub !== appleSub) {
            throw new HttpException(USER_MESSAGES.COLLEGE_ACCOUNT_ALREADY_HAS_APPLE, HttpStatus.CONFLICT);
          }
        }

        if (existingUser) {
          if (existingUser.status === AccountStatus.DISABLED) {
            throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
          }
          if (appleSub) {
            existingUser.appleSub = appleSub;
          }
          existingUser.lastLoggedIn = new Date();
          existingUser.updatedBy = existingUser.id;
          await tx.saveUser(existingUser);

          if (current.status === DirectoryStatus.PENDING || current.userId !== existingUser.id) {
            current.userId = existingUser.id;
            if (current.status === DirectoryStatus.PENDING) {
              current.status = DirectoryStatus.ACTIVE;
            }
            current.updatedBy = existingUser.id;
            await tx.saveDirectory(current);
          }
          return UserMapper.toSession(tenantId, current, existingUser);
        }

        const user = UserMapper.toNewUserAccount(current.id);
        user.loginId = current.role === DirectoryRole.ALUMNI ? current.usn : current.collegeEmail;
        user.passwordHash = await hashPassword(randomBytes(SOCIAL_PASSWORD_PLACEHOLDER_BYTES).toString("hex"));
        user.status = AccountStatus.ACTIVE;
        user.changePasswordRequired = false;
        user.lastLoggedIn = new Date();
        user.appleSub = appleSub;
        await tx.saveUser(user);

        current.userId = user.id;
        current.status = DirectoryStatus.ACTIVE;
        current.updatedBy = user.id;
        await tx.saveDirectory(current);
        return UserMapper.toSession(tenantId, current, user);
      });

      const globalLoginId = directory.role === DirectoryRole.ALUMNI ? directory.usn : directory.collegeEmail;
      await this.upsertGlobalLogin(tenantId, directory.id, globalLoginId);
      await this.redis.del(buildRevokedUserCacheKey(tenantId, account.id));
      return account;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.completeSocialLogin tenantId=${tenantId} directoryId=${directory.id}`,
        "Could not sign you in",
      );
    }
  }

  async changePassword(userId: string, password: string): Promise<void> {
    try {
      this.logger.debug(`User ${userId} is changing the password`);
      const tenantId = this.tenantContext.getTenantId();
      const user = await this.data.findUserById(tenantId, userId);
      if (!user) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      user.passwordHash = await hashPassword(password);
      user.changePasswordRequired = false;
      user.updatedBy = userId;
      await this.data.saveUser(tenantId, user);
      this.logger.log(`Password changed for user ${userId} on ${tenantId}`);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.changePassword userId=${userId}`, "Could not change the password");
    }
  }

  private async applyRow(namespace: string, actorId: string, row: DirectoryCsvRow): Promise<ImportRowOutcome> {
    try {
      this.logger.debug(`User ${actorId} is importing row ${row.rowNumber} (USN ${row.usn}) on ${namespace}`);
      const outcome = await this.data.transaction(namespace, async (tx): Promise<ImportRowResult> => {
        const byEmail = await tx.findDirectoryByCollegeEmail(row.collegeEmail);
        if (byEmail && byEmail.usn !== row.usn) {
          throw new HttpException("College email belongs to a different USN", HttpStatus.CONFLICT);
        }
        const existing = await tx.findDirectoryByUsn(row.usn);
        if (!existing) {
          const created = UserMapper.toNewDirectory(actorId, row);
          await tx.saveDirectory(created);
          if (created.role === DirectoryRole.ALUMNI) {
            return { kind: "created", directory: created, loginId: null, clearLogin: false };
          }
          await this.openCollegeAccount(tx, created, row.password ?? "", actorId);
          return { kind: "created", directory: created, loginId: created.collegeEmail, clearLogin: false };
        }
        if (existing.role === DirectoryRole.ALUMNI && existing.status === DirectoryStatus.ACTIVE && row.role !== DirectoryRole.ALUMNI) {
          throw new HttpException("This USN is already an active alumni account", HttpStatus.CONFLICT);
        }
        const becomingAlumni = existing.role !== DirectoryRole.ALUMNI && row.role === DirectoryRole.ALUMNI;
        if (!row.password && !becomingAlumni && isDirectoryUnchanged(existing, row)) {
          const loginId = existing.role === DirectoryRole.ALUMNI ? existing.usn : existing.collegeEmail;
          return {
            kind: "skipped",
            directory: existing,
            loginId: existing.role === DirectoryRole.ALUMNI && existing.status !== DirectoryStatus.ACTIVE ? null : loginId,
            clearLogin: false,
          };
        }
        UserMapper.applyDirectoryRow(existing, row, actorId);
        await tx.saveDirectory(existing);
        if (existing.role === DirectoryRole.ALUMNI) {
          const user = existing.userId ? await tx.findUserByDirectoryId(existing.id) : null;
          if (user && user.loginId !== existing.usn) {
            user.status = AccountStatus.DISABLED;
            user.updatedBy = actorId;
            await tx.saveUser(user);
          }
          return {
            kind: "updated",
            directory: existing,
            loginId: existing.status === DirectoryStatus.ACTIVE ? existing.usn : null,
            clearLogin: existing.status !== DirectoryStatus.ACTIVE,
          };
        }
        if (row.password) {
          await this.openCollegeAccount(tx, existing, row.password, actorId);
        }
        return { kind: "updated", directory: existing, loginId: existing.collegeEmail, clearLogin: false };
      });
      if (outcome.clearLogin) {
        await this.removeGlobalLogin(namespace, outcome.directory.id);
      } else if (outcome.loginId) {
        await this.upsertGlobalLogin(namespace, outcome.directory.id, outcome.loginId);
      }
      return outcome.kind;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.applyRow namespace=${namespace} actorId=${actorId} row=${row.rowNumber}`,
        USER_MESSAGES.IMPORT_ROW_FAILED,
      );
    }
  }

  private async assertLoginAvailable(tenantId: string, directoryId: string, loginId: string): Promise<void> {
    try {
      this.logger.debug(`Checking login ${loginId} is free for directory ${directoryId} on ${tenantId}`);
      const existing = await this.data.findGlobalByLoginId(GLOBAL_NAMESPACE, loginId);
      if (existing && (existing.tenantId !== tenantId || existing.directoryId !== directoryId)) {
        throw new HttpException(USER_MESSAGES.LOGIN_TAKEN, HttpStatus.CONFLICT);
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.assertLoginAvailable tenantId=${tenantId} directoryId=${directoryId}`,
        "Could not check the login",
      );
    }
  }

  private async upsertGlobalLogin(tenantId: string, directoryId: string, loginId: string): Promise<void> {
    try {
      this.logger.debug(`Saving global login ${loginId} for directory ${directoryId} on ${tenantId}`);
      await this.assertLoginAvailable(tenantId, directoryId, loginId);
      await this.data.transaction(GLOBAL_NAMESPACE, async (tx) => {
        const byDirectory = await tx.findGlobalByDirectory(tenantId, directoryId);
        const byLogin = await tx.findGlobalByLoginId(loginId);
        if (byLogin && (byLogin.tenantId !== tenantId || byLogin.directoryId !== directoryId)) {
          throw new HttpException(USER_MESSAGES.LOGIN_TAKEN, HttpStatus.CONFLICT);
        }
        if (byDirectory) {
          if (byDirectory.loginId !== loginId) {
            byDirectory.loginId = loginId;
            await tx.saveGlobalLogin(byDirectory);
          }
          return;
        }
        await tx.saveGlobalLogin(UserMapper.toGlobalLogin(loginId, tenantId, directoryId));
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.upsertGlobalLogin tenantId=${tenantId} directoryId=${directoryId}`,
        "Could not save the login",
      );
    }
  }

  private async locate(loginId: string): Promise<LocatedDirectory | null> {
    try {
      this.logger.debug(`Locating campus directory for login ${loginId}`);
      const globalLogin = await this.data.findGlobalByLoginId(GLOBAL_NAMESPACE, loginId);
      if (globalLogin) {
        const directory = await this.data.findDirectoryById(globalLogin.tenantId, globalLogin.directoryId);
        if (directory) {
          return { tenantId: globalLogin.tenantId, directory };
        }
      }
      const defaultTenant = this.fallbackTenantId();
      const fallbackDir = await this.data.findDirectoryByCollegeEmail(defaultTenant, loginId);
      if (fallbackDir) {
        return { tenantId: defaultTenant, directory: fallbackDir };
      }
      const byUsn = await this.data.findDirectoryByUsn(defaultTenant, loginId.toUpperCase());
      if (byUsn) {
        return { tenantId: defaultTenant, directory: byUsn };
      }
      return null;
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.locate", "Could not find your campus account");
    }
  }

  private async requireDirectory(namespace: string, usn: string): Promise<CampusDirectory> {
    try {
      this.logger.debug(`Loading directory for USN ${usn} on ${namespace}`);
      const directory = await this.data.findDirectoryByUsn(namespace, usn.trim().toUpperCase());
      if (!directory) {
        throw new HttpException(USER_MESSAGES.USN_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      return directory;
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.requireDirectory namespace=${namespace} usn=${usn}`, "Could not load the directory record");
    }
  }

  private async acceptPassword(
    tenantId: string,
    directory: CampusDirectory,
    user: UserAccount,
    password: string,
    loginId: string,
  ): Promise<LoginLookup> {
    try {
      this.logger.debug(`Checking the password of user ${user.id} on ${tenantId}`);
      const matches = await verifyPassword(password, user.passwordHash);
      if (!matches || user.loginId !== loginId) {
        return { kind: "invalid" };
      }
      user.lastLoggedIn = new Date();
      user.updatedBy = user.id;
      await this.data.saveUser(tenantId, user);
      await this.redis.del(buildRevokedUserCacheKey(tenantId, user.id));
      return { kind: "ok", account: UserMapper.toSession(tenantId, directory, user) };
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.acceptPassword tenantId=${tenantId} userId=${user.id}`, "Could not sign you in");
    }
  }

  private async openCollegeAccount(
    tx: UserTransaction,
    directory: CampusDirectory,
    password: string,
    actorId: string,
  ): Promise<void> {
    try {
      this.logger.debug(`User ${actorId} is opening the college account for directory ${directory.id}`);
      if (password.length < MIN_COLLEGE_PASSWORD_LENGTH) {
        throw new HttpException(USER_MESSAGES.COLLEGE_PASSWORD_REQUIRED, HttpStatus.BAD_REQUEST);
      }
      const existingUser = directory.id ? await tx.findUserByDirectoryId(directory.id) : null;
      const user = existingUser ?? UserMapper.toNewUserAccount(directory.id, actorId);
      user.loginId = directory.collegeEmail;
      user.passwordHash = await hashPassword(password);
      user.status = AccountStatus.ACTIVE;
      user.changePasswordRequired = true;
      user.updatedBy = actorId;
      await tx.saveUser(user);
      directory.userId = user.id;
      directory.status = DirectoryStatus.ACTIVE;
      directory.updatedBy = actorId;
      await tx.saveDirectory(directory);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.openCollegeAccount actorId=${actorId} directoryId=${directory.id}`,
        "Could not open the college account",
      );
    }
  }

  private async disableCollegeLogin(namespace: string, directory: CampusDirectory, actorId: string): Promise<void> {
    try {
      this.logger.debug(`User ${actorId} is disabling the college login for directory ${directory.id} on ${namespace}`);
      if (directory.userId) {
        const user = await this.data.findUserById(namespace, directory.userId);
        if (user && user.loginId !== directory.usn) {
          user.status = AccountStatus.DISABLED;
          user.updatedBy = actorId;
          await this.data.saveUser(namespace, user);
        }
      }
      await this.removeGlobalLogin(namespace, directory.id);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.disableCollegeLogin namespace=${namespace} directoryId=${directory.id}`,
        "Could not disable the college login",
      );
    }
  }

  private async removeGlobalLogin(tenantId: string, directoryId: string): Promise<void> {
    try {
      this.logger.debug(`Removing global login for directory ${directoryId} on ${tenantId}`);
      await this.data.transaction(GLOBAL_NAMESPACE, async (tx) => {
        const existing = await tx.findGlobalByDirectory(tenantId, directoryId);
        if (existing) {
          await tx.removeGlobalLogin(existing.id);
        }
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.removeGlobalLogin tenantId=${tenantId} directoryId=${directoryId}`,
        "Could not remove the login",
      );
    }
  }

  private async requireApprovedAlumni(tenantId: string, usn: string, mobile: string): Promise<CampusDirectory> {
    try {
      this.logger.debug(`Checking alumni ${usn} is approved on ${tenantId}`);
      const directory = await this.requireDirectory(tenantId, usn);
      if (directory.role !== DirectoryRole.ALUMNI) {
        throw new HttpException(USER_MESSAGES.NOT_ALUMNI_CONTACT_ADMIN, HttpStatus.BAD_REQUEST);
      }
      if (directory.status === DirectoryStatus.PENDING || directory.status === DirectoryStatus.GRADUATED) {
        throw new HttpException(
          directory.mobile ? "Waiting for admin approval" : "Submit your mobile number for admin verification",
          HttpStatus.BAD_REQUEST,
        );
      }
      if (directory.status !== DirectoryStatus.ACTIVE) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_DISABLED, HttpStatus.BAD_REQUEST);
      }
      const normalized = normalizeMobile(mobile);
      if (!normalized || directory.mobile !== normalized) {
        throw new HttpException("This mobile number does not match the approved number", HttpStatus.BAD_REQUEST);
      }
      return directory;
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.requireApprovedAlumni tenantId=${tenantId} usn=${usn}`, "Could not verify the alumni account");
    }
  }

  private isProduction(): boolean {
    return this.config.get<string>("NODE_ENV") === PRODUCTION_ENV;
  }

  private debugCode(otp: string): string | undefined {
    if (this.isProduction()) {
      throw new HttpException("SMS is not configured", HttpStatus.SERVICE_UNAVAILABLE);
    }
    return otp;
  }

  private async deliver(to: string, otp: string): Promise<string | undefined> {
    try {
      this.logger.debug(`Sending a verification code to ${to}`);
      let delivered = false;
      try {
        delivered = await this.mail.sendOtp(to, otp);
      } catch (error) {
        const message = error instanceof Error ? error.message : "unknown error";
        this.logger.error(`OTP delivery failed for ${to}: ${message}`);
        if (this.isProduction()) {
          throw new HttpException("The verification email could not be sent", HttpStatus.SERVICE_UNAVAILABLE);
        }
      }
      if (delivered) {
        return undefined;
      }
      if (this.isProduction()) {
        throw new HttpException("Email is not configured", HttpStatus.SERVICE_UNAVAILABLE);
      }
      return otp;
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.deliver", "Could not send the verification email");
    }
  }

  async getStudentForOutpass(userId: string): Promise<StudentOutpassInfo> {
    try {
      this.logger.debug(`Loading outpass student details for user ${userId}`);
      const namespace = this.tenantContext.getTenantId();
      const user = await this.data.findUserById(namespace, userId);
      if (!user) {
        throw new HttpException(USER_MESSAGES.USER_ACCOUNT_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      const directory = await this.data.findDirectoryById(namespace, user.directoryId);
      const profile = await this.data.findProfileByUserId(namespace, userId);
      const fullName = joinFullName(profile?.firstName, profile?.lastName) || directory?.fullName || DEFAULT_DISPLAY_NAME;
      return {
        fullName,
        usn: directory?.usn ?? null,
        isHostelite: directory?.isHostelite ?? false,
        parentPhone: directory?.parentPhone ?? null,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.getStudentForOutpass userId=${userId}`, "Could not load the student details");
    }
  }

  /** Phone + display name for ChangePay external customer login. */
  async getFoodCustomerContact(userId: string): Promise<FoodCustomerContact> {
    try {
      this.logger.debug(`Loading food customer contact for user ${userId}`);
      const fallbackPhone = (this.config.get<string>("changepay.defaultCustomerPhone") || "").trim();
      const localUserId = (this.config.get<string>("LOCAL_LOGIN_USER_ID") || "").trim();
      const localName = (this.config.get<string>("LOCAL_LOGIN_FULL_NAME") || DEFAULT_DISPLAY_NAME).trim();

      // Synthetic local-dev JWT subject is not a campus DB user.
      if (localUserId && userId === localUserId) {
        const phone = toE164Mobile(fallbackPhone);
        if (!phone) {
          throw new HttpException("Set CHANGEPAY_DEFAULT_CUSTOMER_PHONE for local food ordering", HttpStatus.BAD_REQUEST);
        }
        return { phone, profileName: localName || DEFAULT_DISPLAY_NAME };
      }

      const namespace = this.tenantContext.getTenantId();
      const user = await this.data.findUserById(namespace, userId);
      if (!user) {
        const phone = toE164Mobile(fallbackPhone);
        if (phone) {
          return { phone, profileName: localName || DEFAULT_DISPLAY_NAME };
        }
        throw new HttpException(USER_MESSAGES.USER_ACCOUNT_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      const directory = await this.data.findDirectoryById(namespace, user.directoryId);
      if (!directory) {
        throw new HttpException("Campus directory entry not found", HttpStatus.NOT_FOUND);
      }

      const profile = await this.data.findProfileByUserId(namespace, userId);
      const profileName = joinFullName(profile?.firstName, profile?.lastName) || directory.fullName || DEFAULT_DISPLAY_NAME;

      if (directory.mobile) {
        const phone = toE164Mobile(directory.mobile);
        if (phone) {
          return { phone, profileName };
        }
        throw new HttpException("Campus mobile number is invalid for food ordering", HttpStatus.BAD_REQUEST);
      }

      const fallback = toE164Mobile(fallbackPhone);
      if (fallback) {
        return { phone: fallback, profileName };
      }
      throw new HttpException("Add a mobile number to your campus profile before ordering food", HttpStatus.BAD_REQUEST);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.getFoodCustomerContact userId=${userId}`, "Could not load your contact details");
    }
  }

  async updateTheme(userId: string, theme: string): Promise<ThemeResDto> {
    try {
      this.logger.debug(`User ${userId} is updating the theme to ${theme}`);
      if (!(THEME_OPTIONS as readonly string[]).includes(theme)) {
        throw new HttpException(
          `Invalid theme option. Allowed values: ${THEME_OPTIONS.join(", ")}`,
          HttpStatus.BAD_REQUEST,
        );
      }
      const namespace = this.tenantContext.getTenantId();
      const user = await this.data.findUserById(namespace, userId);
      if (!user) {
        this.logger.debug(`User ${userId} has no campus account; theme ${theme} is not persisted`);
        return { theme };
      }
      user.theme = theme;
      await this.data.saveUser(namespace, user);
      return { theme };
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.updateTheme userId=${userId}`, "Could not update the theme");
    }
  }

  /**
   * Controlled account deletion (not a full campus-record wipe):
   * 1) Disable login + soft-delete personal account/profile now
   * 2) After grace period, hard-delete personal account/profile only
   * Institutional records (outpass, directory history, admin/security/financial data) are retained.
   */
  async requestAccountDeletion(userId: string, dto: DeleteAccountReqDto): Promise<DeleteAccountResDto> {
    try {
      this.logger.debug(`User ${userId} is requesting account deletion: ${JSON.stringify(redactSecrets(dto))}`);
      if (!dto.confirmed) {
        throw new HttpException("Confirm permanent deletion to continue", HttpStatus.BAD_REQUEST);
      }
      if (!(ACCOUNT_DELETION_REASONS as readonly string[]).includes(dto.reason)) {
        throw new HttpException("Invalid deletion reason", HttpStatus.BAD_REQUEST);
      }
      if (dto.reason === ACCOUNT_DELETION_OTHER_REASON && !dto.reasonDetail?.trim()) {
        throw new HttpException("Please write your reason", HttpStatus.BAD_REQUEST);
      }

      const namespace = this.tenantContext.getTenantId();
      const audit = getAuditContext();
      const actorId = audit.userId ?? userId;

      const user = await this.data.findUserById(namespace, userId);
      if (!user) {
        throw new HttpException(USER_MESSAGES.ACCOUNT_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      const directory = await this.data.findDirectoryById(namespace, user.directoryId);
      const deletedAt = new Date();

      await this.data.transaction(namespace, async (tx) => {
        const current = await tx.findUserById(userId);
        if (!current) {
          throw new HttpException(USER_MESSAGES.ACCOUNT_NOT_FOUND, HttpStatus.NOT_FOUND);
        }

        current.status = AccountStatus.DISABLED;
        current.deletionReason = dto.reason as AccountDeletionReason;
        current.deletionReasonDetail = dto.reasonDetail?.trim().slice(0, DELETION_REASON_DETAIL_MAX_LENGTH) ?? null;
        current.updatedBy = actorId;
        current.deletedBy = actorId;
        await tx.saveUser(current);
        await tx.softDeleteUserAccount(current);

        const profile = await tx.findProfileByUserId(userId);
        if (profile) {
          profile.updatedBy = actorId;
          profile.deletedBy = actorId;
          await tx.saveProfile(profile);
          await tx.softDeleteProfile(profile);
        }

        if (directory) {
          const dir = await tx.findDirectoryById(directory.id);
          if (dir) {
            dir.status = DirectoryStatus.DISABLED;
            dir.updatedBy = actorId;
            await tx.saveDirectory(dir);
          }
        }
      });

      try {
        await this.notifications.softDeleteDeviceTokensForUser(namespace, userId, actorId);
      } catch (error) {
        // Push tokens are best-effort cleanup; the account is already disabled, so deletion still succeeds.
        const message = error instanceof Error ? error.message : "unknown";
        this.logger.warn(`Could not soft-delete device tokens for ${userId}: ${message}`);
      }

      if (directory) {
        await this.removeGlobalLogin(namespace, directory.id);
      }
      await this.redis.set(buildRevokedUserCacheKey(namespace, userId), "1", USER_REVOKED_TTL_SECONDS);

      const hardDeleteAfter = new Date(deletedAt.getTime() + ACCOUNT_DELETION_GRACE_DAYS * MS_PER_DAY);
      this.logger.log(
        `Account deletion scheduled for user ${userId} on ${namespace}; hard delete after ${hardDeleteAfter.toISOString()}`,
      );

      return {
        scheduled: true,
        hardDeleteAfter: hardDeleteAfter.toISOString(),
        gracePeriodDays: ACCOUNT_DELETION_GRACE_DAYS,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.requestAccountDeletion userId=${userId}`, "Could not delete your account");
    }
  }

  /**
   * Hard-delete personal account/profile rows past the grace period.
   * Never deletes outpass, payments, disciplinary, or college directory identity rows.
   */
  async purgeExpiredDeletedAccounts(): Promise<number> {
    try {
      this.logger.debug("Purging accounts past the deletion grace period");
      const database = this.config.get<TenantNamespacesConfig>("database");
      const namespaces = (database?.namespaces ?? []).filter((ns) => ns !== GLOBAL_NAMESPACE);
      const cutoff = new Date(Date.now() - ACCOUNT_DELETION_GRACE_DAYS * MS_PER_DAY);
      let purged = 0;

      // Each campus is a separate database, and each account is purged on its own so one failure does not block the rest.
      for (const namespace of namespaces) {
        let due: UserAccount[] = [];
        try {
          due = await this.data.findUsersDueForHardDelete(namespace, cutoff);
        } catch (error) {
          const message = error instanceof Error ? error.message : "unknown";
          this.logger.warn(`Purge scan failed for ${namespace}: ${message}`);
          continue;
        }

        for (const row of due) {
          try {
            if (row.directoryId) {
              await this.removeGlobalLogin(namespace, row.directoryId);
            }
            await this.purgeNotificationsBestEffort(namespace, row.id);
            await this.data.hardDeleteAccountCascade(namespace, row.id);
            purged += 1;
            this.logger.log(`Hard-deleted account ${row.id} on ${namespace}`);
          } catch (error) {
            const message = error instanceof Error ? error.message : "unknown";
            this.logger.error(`Hard-delete failed for ${row.id} on ${namespace}: ${message}`);
          }
        }
      }

      return purged;
    } catch (error) {
      rethrowServiceError(error, this.logger, "UserService.purgeExpiredDeletedAccounts", "Could not purge deleted accounts");
    }
  }

  private async purgeNotificationsBestEffort(namespace: string, userId: string): Promise<void> {
    try {
      this.logger.debug(`Purging notification data of user ${userId} on ${namespace}`);
      try {
        await this.notifications.purgeForUser(namespace, userId);
      } catch (error) {
        // Older campus databases may not have the notification tables yet; the account purge must still run.
        const message = error instanceof Error ? error.message : "unknown error";
        this.logger.warn(`Skipped notification/device cleanup for user ${userId} on ${namespace}: ${message}`);
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.purgeNotificationsBestEffort namespace=${namespace} userId=${userId}`,
        "Could not remove the account notifications",
      );
    }
  }

  async findUserIdsByRoles(namespace: string, roles: DirectoryRole[]): Promise<string[]> {
    try {
      this.logger.debug(`Loading user ids with roles ${roles.join(",")} on ${namespace}`);
      return await this.data.findUserIdsByRoles(namespace, roles);
    } catch (error) {
      rethrowServiceError(error, this.logger, `UserService.findUserIdsByRoles namespace=${namespace}`, "Could not load the users");
    }
  }

  /**
   * Suspends an account during content moderation: disables login & directory row,
   * clears global lookup, soft-deletes push tokens, and revokes active JWT sessions.
   */
  async suspendAccountForModeration(
    namespace: string,
    targetUserId: string,
    actorId: string,
  ): Promise<boolean> {
    try {
      this.logger.debug(`User ${actorId} is suspending user ${targetUserId} in namespace ${namespace}`);
      const existing = await this.data.findUserById(namespace, targetUserId);
      if (!existing) {
        return false;
      }

      await this.data.transaction(namespace, async (tx) => {
        const user = await tx.findUserById(targetUserId);
        if (!user) return;
        user.status = AccountStatus.DISABLED;
        user.updatedBy = actorId;
        await tx.saveUser(user);

        if (user.directoryId) {
          const directory = await tx.findDirectoryById(user.directoryId);
          if (directory) {
            directory.status = DirectoryStatus.DISABLED;
            directory.updatedBy = actorId;
            await tx.saveDirectory(directory);
          }
        }
      });

      if (existing.directoryId) {
        await this.removeGlobalLogin(namespace, existing.directoryId);
      }

      try {
        await this.notifications.softDeleteDeviceTokensForUser(namespace, targetUserId, actorId);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Could not soft-delete push tokens while suspending user ${targetUserId}: ${reason}`);
      }

      await this.redis.set(buildRevokedUserCacheKey(namespace, targetUserId), "1", USER_REVOKED_TTL_SECONDS);
      this.logger.log(`Suspended user ${targetUserId} on ${namespace} by moderator ${actorId}`);
      return true;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `UserService.suspendAccountForModeration userId=${targetUserId} namespace=${namespace}`,
        "Could not suspend the user account",
      );
    }
  }
}
