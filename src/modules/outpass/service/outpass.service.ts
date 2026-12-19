import { randomUUID } from "crypto";
import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { UserService } from "src/modules/user/service/user.service";
import { CreateOutpassReqDto } from "../dto/request/create-outpass.req.dto";
import { GateScanReqDto } from "../dto/request/gate-scan.req.dto";
import { UpdateOutpassStatusReqDto } from "../dto/request/update-outpass-status.req.dto";
import { GateScanResDto } from "../dto/response/gate-scan.res.dto";
import { OutpassResDto } from "../dto/response/outpass.res.dto";
import { OutpassStatus } from "../entity/enums/outpass-status.enum";
import { PassType } from "../entity/enums/pass-type.enum";
import { OutpassRequest } from "../entity/outpass.model";
import { OutpassMapper } from "../mapper/outpass.mapper";
import { OutpassDataService } from "./outpass-data.service";
import { SmsNotificationService } from "./sms-notification.service";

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

  async getPrefill(userId: string): Promise<{
    isHostelite: boolean;
    parentPhone: string | null;
    usn: string | null;
    fullName: string;
  }> {
    const student = await this.user.getStudentForOutpass(userId);
    return {
      isHostelite: student.isHostelite,
      parentPhone: student.parentPhone,
      usn: student.usn,
      fullName: student.fullName,
    };
  }

  async create(userId: string, body: CreateOutpassReqDto): Promise<OutpassResDto> {
    try {
      this.logger.debug(`create userId=${userId}`);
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
      throw new HttpException(
        "Outpass requests are only permitted for registered hostelite students",
        HttpStatus.BAD_REQUEST,
      );
    }

    // If return is on another day or after 10:00 PM, it is strictly classified as LEAVE
    const isSameDay =
      departure.getFullYear() === returnTime.getFullYear() &&
      departure.getMonth() === returnTime.getMonth() &&
      departure.getDate() === returnTime.getDate();

    const returnHour = returnTime.getHours();
    const returnMinute = returnTime.getMinutes();
    const isPast10Pm = returnHour > 22 || (returnHour === 22 && returnMinute > 0);

    let effectivePassType = body.passType ?? PassType.OUTPASS;
    if (!isSameDay || isPast10Pm) {
      effectivePassType = PassType.LEAVE;
    }

    const outpass = new OutpassRequest();
    outpass.id = randomUUID();
    outpass.studentId = userId;
    outpass.studentName = student.fullName;
    outpass.usn = student.usn;
    outpass.roomNumber = body.roomNumber ?? null;
    // Snapshot official parent phone from campus directory (ignore client-sent value)
    outpass.parentPhone = student.parentPhone?.trim() || null;
    outpass.passType = effectivePassType;
    outpass.destination = body.destination.trim();
    outpass.reason = body.reason.trim();
    outpass.departureTime = departure;
    outpass.returnTime = returnTime;
    outpass.status = OutpassStatus.PENDING;
    outpass.qrToken = randomUUID();
    outpass.createdBy = userId;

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
        data: { screen: "outpass", outpassId: saved.id },
      },
    );

    return OutpassMapper.toResponse(saved);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OutpassService.create userId=${userId}`,
        "Could not create your outpass request",
      );
    }
  }

  async getMyRequests(userId: string): Promise<OutpassResDto[]> {
    try {
      this.logger.debug(`getMyRequests userId=${userId}`);
      const namespace = this.tenantContext.getTenantId();
      const rows = await this.data.findByStudentId(namespace, userId);
      return rows.map(OutpassMapper.toResponse);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OutpassService.getMyRequests userId=${userId}`,
        "Could not load your outpass requests",
      );
    }
  }

  async getAdminRequests(): Promise<OutpassResDto[]> {
    try {
      this.logger.debug("getAdminRequests");
      const namespace = this.tenantContext.getTenantId();
      const rows = await this.data.findAll(namespace, 100);
      return rows.map(OutpassMapper.toResponse);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        "OutpassService.getAdminRequests",
        "Could not load outpass requests",
      );
    }
  }

  async getById(userId: string, id: string): Promise<OutpassResDto> {
    try {
      this.logger.debug(`getById userId=${userId} id=${id}`);
      const namespace = this.tenantContext.getTenantId();
      const row = await this.data.findById(namespace, id);
      if (!row) {
        throw new HttpException("Outpass request not found", HttpStatus.NOT_FOUND);
      }
      return OutpassMapper.toResponse(row);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OutpassService.getById userId=${userId} id=${id}`,
        "Could not load the outpass request",
      );
    }
  }

  async cancel(userId: string, id: string): Promise<OutpassResDto> {
    try {
      this.logger.debug(`cancel userId=${userId} id=${id}`);
      const namespace = this.tenantContext.getTenantId();
    const row = await this.data.findById(namespace, id);
    if (!row) {
      throw new HttpException("Outpass request not found", HttpStatus.NOT_FOUND);
    }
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
      rethrowServiceError(
        error,
        this.logger,
        `OutpassService.cancel userId=${userId} id=${id}`,
        "Could not cancel your outpass request",
      );
    }
  }

  async review(actorId: string, id: string, body: UpdateOutpassStatusReqDto): Promise<OutpassResDto> {
    try {
      this.logger.debug(`review actorId=${actorId} id=${id}`);
      const namespace = this.tenantContext.getTenantId();
    const row = await this.data.findById(namespace, id);
    if (!row) {
      throw new HttpException("Outpass request not found", HttpStatus.NOT_FOUND);
    }
    if (row.status !== OutpassStatus.PENDING) {
      throw new HttpException("This outpass request is no longer pending", HttpStatus.BAD_REQUEST);
    }

    row.status = body.status;
    row.reviewedBy = actorId;
    row.reviewedAt = new Date();
    row.rejectionReason = body.status === OutpassStatus.REJECTED ? body.rejectionReason ?? null : null;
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
      data: { screen: "outpass", outpassId: saved.id },
    });

    return OutpassMapper.toResponse(saved);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OutpassService.review actorId=${actorId} id=${id}`,
        "Could not review the outpass request",
      );
    }
  }

  async gateScan(actorId: string, body: GateScanReqDto): Promise<GateScanResDto> {
    try {
      this.logger.debug(`gateScan actorId=${actorId}`);
      const namespace = this.tenantContext.getTenantId();
    const token = body.qrToken.trim();
    const row = await this.data.findByQrTokenOrId(namespace, token);
    if (!row) {
      throw new HttpException("Invalid QR token: No matching outpass found.", HttpStatus.NOT_FOUND);
    }

    // Auto-detect scan action if not explicitly supplied
    let action = body.scanType;
    if (!action) {
      if (row.status === OutpassStatus.APPROVED) {
        action = "EXIT";
      } else if (row.status === OutpassStatus.ACTIVE) {
        action = "ENTRY";
      } else {
        throw new HttpException(
          `Cannot scan outpass: Current status is '${row.status}'. Only APPROVED (for exit) or ACTIVE (for entry) passes can be scanned at the gate.`,
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    const now = new Date();
    let messageText = "";
    let smsSent = false;

    if (action === "EXIT") {
      if (row.status !== OutpassStatus.APPROVED) {
        throw new HttpException(
          `Cannot log EXIT: Outpass status must be 'APPROVED' (Current status: '${row.status}').`,
          HttpStatus.BAD_REQUEST,
        );
      }
      row.status = OutpassStatus.ACTIVE;
      row.actualExitTime = now;
      row.updatedBy = actorId;

      if (row.parentPhone) {
        const smsRes = await this.sms.sendExitAlert({
          parentPhone: row.parentPhone,
          studentName: row.studentName || "Student",
          usn: row.usn,
          destination: row.destination,
          exitTime: now,
          expectedReturnTime: row.returnTime,
        });
        smsSent = smsRes.success;
        messageText = smsRes.text;
      } else {
        messageText = `Checked OUT successfully at hostel gate. (No parent phone registered)`;
      }
    } else {
      // ENTRY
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

      if (row.parentPhone) {
        const smsRes = await this.sms.sendEntryAlert({
          parentPhone: row.parentPhone,
          studentName: row.studentName || "Student",
          usn: row.usn,
          entryTime: now,
          isOverdue,
        });
        smsSent = smsRes.success;
        messageText = smsRes.text;
      } else {
        messageText = `Checked IN safely to hostel. (No parent phone registered)`;
      }
    }

    const saved = await this.data.save(namespace, row);
    this.logger.log(`Gate scan ${action} recorded for outpass ${saved.id}. Status: ${saved.status}. Parent SMS sent: ${smsSent}`);

    if (saved.status === OutpassStatus.OVERDUE) {
      void this.notifications.notify({
        userIds: [saved.studentId],
        category: NotificationCategory.OUTPASS,
        type: NotificationType.OUTPASS_OVERDUE,
        title: "Late hostel return",
        body: `You returned after the expected time for your outpass to ${saved.destination}`,
        actorId: actorId,
        data: { screen: "outpass", outpassId: saved.id },
      });
      void this.notifications.notifyRoles(
        [DirectoryRole.WARDEN, DirectoryRole.SUPER_ADMIN],
        {
          category: NotificationCategory.OUTPASS,
          type: NotificationType.OUTPASS_OVERDUE,
          title: "Student returned late",
          body: `${saved.studentName || "Student"} returned late from ${saved.destination}`,
          actorId: actorId,
          data: { screen: "outpass", outpassId: saved.id },
        },
      );
    }

    return {
      actionTaken: action,
      outpass: OutpassMapper.toResponse(saved),
      parentPhone: saved.parentPhone ?? null,
      smsSent,
      messageText,
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OutpassService.gateScan actorId=${actorId}`,
        "Could not record the gate scan",
      );
    }
  }
}
