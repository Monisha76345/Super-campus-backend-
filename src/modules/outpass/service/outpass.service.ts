import { randomUUID } from "crypto";
import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { UserService } from "src/modules/user/service/user.service";
import {
  DEFAULT_STUDENT_NAME,
  OUTPASS_NOT_FOUND_MESSAGE,
  OUTPASS_NOTIFICATION_SCREEN,
} from "../constants/outpass.constants";
import { CreateOutpassReqDto } from "../dto/request/create-outpass.req.dto";
import { GateScanReqDto } from "../dto/request/gate-scan.req.dto";
import { UpdateOutpassStatusReqDto } from "../dto/request/update-outpass-status.req.dto";
import { GateScanResDto } from "../dto/response/gate-scan.res.dto";
import { OutpassPrefillResDto } from "../dto/response/outpass-prefill.res.dto";
import { OutpassResDto } from "../dto/response/outpass.res.dto";
import { GateScanType } from "../entity/enums/gate-scan-type.enum";
import { OutpassStatus } from "../entity/enums/outpass-status.enum";
import { OutpassRequest } from "../entity/outpass.model";
import { resolvePassType } from "../helpers/outpass-pass-type.helper";
import { OutpassMapper } from "../mapper/outpass.mapper";
import { GateScanOutcome } from "../types/outpass.types";
import { OutpassDataService } from "./outpass-data.service";
import { SmsNotificationService } from "./sms-notification.service";
import { PaginatedResult } from "src/core/common/types/pagination.types";

@Injectable()
export class OutpassService {
  private readonly logger = new Logger(OutpassService.name);

  constructor(
    private readonly data: OutpassDataService,
    private readonly user: UserService,
    private readonly tenantContext: TenantContextService,
    private readonly sms: SmsNotificationService,
    private readonly notifications: NotificationService,
  ) {}

  async getPrefill(userId: string): Promise<OutpassPrefillResDto> {
    try {
      this.logger.debug(`User ${userId} is loading the outpass form prefill`);
      const student = await this.user.getStudentForOutpass(userId);
      return OutpassMapper.toPrefillResponse(student);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.getPrefill userId=${userId}`, "Could not load your outpass details");
    }
  }

  async create(userId: string, body: CreateOutpassReqDto): Promise<OutpassResDto> {
    try {
      this.logger.debug(`User ${userId} is creating an outpass request: ${JSON.stringify(redactSecrets(body))}`);
      const namespace = this.tenantContext.getTenantId();
      const departure = new Date(body.departureTime);
      const returnTime = new Date(body.returnTime);

      if (isNaN(departure.getTime()) || isNaN(returnTime.getTime())) {
        throw new HttpException("Invalid departure or return timestamp", HttpStatus.BAD_REQUEST);
      }

      if (returnTime <= departure) {
        throw new HttpException("Return time must be after departure time", HttpStatus.BAD_REQUEST);
      }

      // Retrieve student profile and info through UserService (respecting layer boundaries)
      const student = await this.user.getStudentForOutpass(userId);

      if (!student.isHostelite) {
        throw new HttpException("Outpass requests are only permitted for registered hostelite students", HttpStatus.BAD_REQUEST);
      }

      const passType = resolvePassType(body.passType, departure, returnTime);
      const outpass = OutpassMapper.toEntity(body, userId, student, passType, departure, returnTime);

      const saved = await this.data.save(namespace, outpass);
      this.logger.log(`Created outpass request ${saved.id} for student ${userId} on ${namespace}`);

      void this.notifications.notifyRoles(
        [DirectoryRole.WARDEN, DirectoryRole.SUPER_ADMIN, DirectoryRole.CAMPUS_ADMIN],
        {
          category: NotificationCategory.OUTPASS,
          type: NotificationType.OUTPASS_SUBMITTED,
          title: "New outpass request",
          body: `${student.fullName} requested outpass to ${saved.destination}`,
          actorId: userId,
          data: { screen: OUTPASS_NOTIFICATION_SCREEN, outpassId: saved.id },
        },
      );

      return OutpassMapper.toResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.create userId=${userId}`, "Could not create the outpass request");
    }
  }

  async getMyRequests(userId: string, query: PaginationQueryDto): Promise<PaginatedResult<OutpassResDto>> {
    try {
      this.logger.debug(`User ${userId} is loading their outpass requests: ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [rows, total] = await this.data.findPageByStudentId(namespace, userId, toPageWindow(query));
      return paginated(rows.map(OutpassMapper.toResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.getMyRequests userId=${userId}`, "Could not load your outpass requests");
    }
  }

  async getAdminRequests(query: PaginationQueryDto): Promise<PaginatedResult<OutpassResDto>> {
    try {
      this.logger.debug(`Admin is loading campus outpass requests: ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [rows, total] = await this.data.findPage(namespace, toPageWindow(query));
      return paginated(rows.map(OutpassMapper.toResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, "OutpassService.getAdminRequests", "Could not load the outpass requests");
    }
  }

  async getById(userId: string, id: string): Promise<OutpassResDto> {
    try {
      this.logger.debug(`User ${userId} is loading outpass ${id}`);
      const namespace = this.tenantContext.getTenantId();
      const row = await this.requireById(namespace, id);
      return OutpassMapper.toResponse(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.getById outpassId=${id} userId=${userId}`, "Could not load the outpass");
    }
  }

  async cancel(userId: string, id: string): Promise<OutpassResDto> {
    try {
      this.logger.debug(`User ${userId} is cancelling outpass ${id}`);
      const namespace = this.tenantContext.getTenantId();
      const row = await this.requireById(namespace, id);
      if (row.studentId !== userId) {
        throw new HttpException("You can only cancel your own outpass request", HttpStatus.BAD_REQUEST);
      }
      if (row.status !== OutpassStatus.PENDING) {
        throw new HttpException("Only pending outpass requests can be cancelled", HttpStatus.BAD_REQUEST);
      }

      row.status = OutpassStatus.CANCELLED;
      row.updatedBy = userId;
      const saved = await this.data.save(namespace, row);
      this.logger.log(`Cancelled outpass ${saved.id} by student ${userId} on ${namespace}`);
      return OutpassMapper.toResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.cancel outpassId=${id} userId=${userId}`, "Could not cancel the outpass");
    }
  }

  async review(actorId: string, id: string, body: UpdateOutpassStatusReqDto): Promise<OutpassResDto> {
    try {
      this.logger.debug(`User ${actorId} is reviewing outpass ${id}: ${JSON.stringify(redactSecrets(body))}`);
      const namespace = this.tenantContext.getTenantId();
      const row = await this.requireById(namespace, id);
      if (row.status !== OutpassStatus.PENDING) {
        throw new HttpException("This outpass request is no longer pending", HttpStatus.BAD_REQUEST);
      }

      row.status = body.status;
      row.reviewedBy = actorId;
      row.reviewedAt = new Date();
      row.rejectionReason = body.status === OutpassStatus.REJECTED ? body.rejectionReason ?? null : null;
      if (body.status === OutpassStatus.APPROVED && !row.qrToken) {
        row.qrToken = randomUUID();
      }
      row.updatedBy = actorId;

      const saved = await this.data.save(namespace, row);
      this.logger.log(`Reviewed outpass ${saved.id}: status=${saved.status} by admin ${actorId} on ${namespace}`);

      const approved = saved.status === OutpassStatus.APPROVED;
      void this.notifications.notify({
        userIds: [saved.studentId],
        category: NotificationCategory.OUTPASS,
        type: approved ? NotificationType.OUTPASS_APPROVED : NotificationType.OUTPASS_REJECTED,
        title: approved ? "Outpass approved" : "Outpass rejected",
        body: approved
          ? `Your outpass to ${saved.destination} was approved`
          : `Your outpass to ${saved.destination} was rejected${saved.rejectionReason ? `: ${saved.rejectionReason}` : ""}`,
        actorId: actorId,
        data: { screen: OUTPASS_NOTIFICATION_SCREEN, outpassId: saved.id },
      });

      return OutpassMapper.toResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.review outpassId=${id} actorId=${actorId}`, "Could not review the outpass");
    }
  }

  async gateScan(actorId: string, body: GateScanReqDto): Promise<GateScanResDto> {
    try {
      this.logger.debug(`User ${actorId} is scanning an outpass at the gate (scanType=${body.scanType ?? "auto"})`);
      const namespace = this.tenantContext.getTenantId();
      const token = body.qrToken?.trim() ?? "";
      if (!token) {
        throw new HttpException("QR token is required.", HttpStatus.BAD_REQUEST);
      }
      const row = await this.data.findByQrToken(namespace, token);
      if (!row) {
        throw new HttpException("Invalid QR token: No matching outpass found.", HttpStatus.NOT_FOUND);
      }

      const action = body.scanType ?? this.detectScanType(row);
      const now = new Date();
      if (action === GateScanType.EXIT) {
        this.recordExit(row, actorId, now);
      } else {
        this.recordEntry(row, actorId, now);
      }

      const saved = await this.data.save(namespace, row);
      const outcome =
        action === GateScanType.EXIT
          ? await this.sendExitAlert(saved, now)
          : await this.sendEntryAlert(saved, now);
      this.logger.log(`Gate scan ${action} recorded for outpass ${saved.id}. Status: ${saved.status}. Parent SMS sent: ${outcome.smsSent}`);

      if (saved.status === OutpassStatus.OVERDUE) {
        this.notifyLateReturn(saved, actorId);
      }

      return OutpassMapper.toGateScanResponse(action, saved, outcome);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.gateScan actorId=${actorId}`, "Could not record the gate scan");
    }
  }

  private async requireById(namespace: string, id: string): Promise<OutpassRequest> {
    try {
      this.logger.debug(`Loading outpass ${id} on ${namespace}`);
      const row = await this.data.findById(namespace, id);
      if (!row) {
        throw new HttpException(OUTPASS_NOT_FOUND_MESSAGE, HttpStatus.NOT_FOUND);
      }
      return row;
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.requireById outpassId=${id} namespace=${namespace}`, "Could not load the outpass");
    }
  }

  private detectScanType(row: OutpassRequest): GateScanType {
    if (row.status === OutpassStatus.APPROVED) {
      return GateScanType.EXIT;
    }
    if (row.status === OutpassStatus.ACTIVE) {
      return GateScanType.ENTRY;
    }
    throw new HttpException(
      `Cannot scan outpass: Current status is '${row.status}'. Only APPROVED (for exit) or ACTIVE (for entry) passes can be scanned at the gate.`,
      HttpStatus.BAD_REQUEST,
    );
  }

  private recordExit(row: OutpassRequest, actorId: string, now: Date): void {
    this.logger.debug(`User ${actorId} is logging EXIT for outpass ${row.id}`);
    if (row.status !== OutpassStatus.APPROVED) {
      throw new HttpException(
        `Cannot log EXIT: Outpass status must be 'APPROVED' (Current status: '${row.status}').`,
        HttpStatus.BAD_REQUEST,
      );
    }
    row.status = OutpassStatus.ACTIVE;
    row.actualExitTime = now;
    row.updatedBy = actorId;
  }

  private recordEntry(row: OutpassRequest, actorId: string, now: Date): void {
    this.logger.debug(`User ${actorId} is logging ENTRY for outpass ${row.id}`);
    if (row.status !== OutpassStatus.ACTIVE) {
      throw new HttpException(
        `Cannot log ENTRY: Outpass status must be 'ACTIVE' (Current status: '${row.status}').`,
        HttpStatus.BAD_REQUEST,
      );
    }
    const isOverdue = now > new Date(row.returnTime);
    row.status = isOverdue ? OutpassStatus.OVERDUE : OutpassStatus.COMPLETED;
    row.actualEntryTime = now;
    row.updatedBy = actorId;
  }

  private async sendExitAlert(row: OutpassRequest, now: Date): Promise<GateScanOutcome> {
    try {
      this.logger.debug(`Sending exit alert to the parent for outpass ${row.id}`);
      if (!row.parentPhone) {
        return { smsSent: false, messageText: `Checked OUT successfully at hostel gate. (No parent phone registered)` };
      }
      const smsRes = await this.sms.sendExitAlert({
        parentPhone: row.parentPhone,
        studentName: row.studentName || DEFAULT_STUDENT_NAME,
        usn: row.usn,
        destination: row.destination,
        exitTime: now,
        expectedReturnTime: row.returnTime,
      });
      return { smsSent: smsRes.success, messageText: smsRes.text };
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.sendExitAlert outpassId=${row.id}`, "Could not notify the parent about the gate exit");
    }
  }

  private async sendEntryAlert(row: OutpassRequest, now: Date): Promise<GateScanOutcome> {
    try {
      this.logger.debug(`Sending entry alert to the parent for outpass ${row.id}`);
      if (!row.parentPhone) {
        return { smsSent: false, messageText: `Checked IN safely to hostel. (No parent phone registered)` };
      }
      const smsRes = await this.sms.sendEntryAlert({
        parentPhone: row.parentPhone,
        studentName: row.studentName || DEFAULT_STUDENT_NAME,
        usn: row.usn,
        entryTime: now,
        isOverdue: row.status === OutpassStatus.OVERDUE,
      });
      return { smsSent: smsRes.success, messageText: smsRes.text };
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassService.sendEntryAlert outpassId=${row.id}`, "Could not notify the parent about the gate entry");
    }
  }

  private notifyLateReturn(saved: OutpassRequest, actorId: string): void {
    void this.notifications.notify({
      userIds: [saved.studentId],
      category: NotificationCategory.OUTPASS,
      type: NotificationType.OUTPASS_OVERDUE,
      title: "Late hostel return",
      body: `You returned after the expected time for your outpass to ${saved.destination}`,
      actorId: actorId,
      data: { screen: OUTPASS_NOTIFICATION_SCREEN, outpassId: saved.id },
    });
    void this.notifications.notifyRoles(
      [DirectoryRole.WARDEN, DirectoryRole.SUPER_ADMIN],
      {
        category: NotificationCategory.OUTPASS,
        type: NotificationType.OUTPASS_OVERDUE,
        title: "Student returned late",
        body: `${saved.studentName || DEFAULT_STUDENT_NAME} returned late from ${saved.destination}`,
        actorId: actorId,
        data: { screen: OUTPASS_NOTIFICATION_SCREEN, outpassId: saved.id },
      },
    );
  }
}
