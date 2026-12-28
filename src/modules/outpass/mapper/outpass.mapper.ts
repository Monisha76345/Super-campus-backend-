import { randomUUID } from "crypto";
import { CreateOutpassReqDto } from "../dto/request/create-outpass.req.dto";
import { GateScanResDto } from "../dto/response/gate-scan.res.dto";
import { OutpassPrefillResDto } from "../dto/response/outpass-prefill.res.dto";
import { OutpassResDto } from "../dto/response/outpass.res.dto";
import { GateScanType } from "../entity/enums/gate-scan-type.enum";
import { OutpassStatus } from "../entity/enums/outpass-status.enum";
import { PassType } from "../entity/enums/pass-type.enum";
import { OutpassRequest } from "../entity/outpass.model";
import { toIsoString, toIsoStringOrNull } from "../helpers/outpass-date.helper";
import { GateScanOutcome, OutpassStudentProfile } from "../types/outpass.types";

export class OutpassMapper {
  static toResponse(row: OutpassRequest): OutpassResDto {
    return {
      id: row.id,
      studentId: row.studentId,
      studentName: row.studentName ?? null,
      usn: row.usn ?? null,
      roomNumber: row.roomNumber ?? null,
      parentPhone: row.parentPhone ?? null,
      passType: row.passType || PassType.OUTPASS,
      destination: row.destination,
      reason: row.reason,
      departureTime: toIsoString(row.departureTime),
      returnTime: toIsoString(row.returnTime),
      status: row.status,
      reviewedBy: row.reviewedBy ?? null,
      reviewedAt: toIsoStringOrNull(row.reviewedAt),
      rejectionReason: row.rejectionReason ?? null,
      actualExitTime: toIsoStringOrNull(row.actualExitTime),
      actualEntryTime: toIsoStringOrNull(row.actualEntryTime),
      qrToken: row.qrToken ?? null,
      createdAt: toIsoString(row.createdAt),
      updatedAt: toIsoString(row.updatedAt),
    };
  }

  static toPrefillResponse(student: OutpassStudentProfile): OutpassPrefillResDto {
    return {
      isHostelite: student.isHostelite,
      parentPhone: student.parentPhone,
      usn: student.usn,
      fullName: student.fullName,
    };
  }

  static toEntity(
    body: CreateOutpassReqDto,
    studentId: string,
    student: OutpassStudentProfile,
    passType: PassType,
    departure: Date,
    returnTime: Date,
  ): OutpassRequest {
    const outpass = new OutpassRequest();
    outpass.id = randomUUID();
    outpass.studentId = studentId;
    outpass.studentName = student.fullName;
    outpass.usn = student.usn;
    outpass.roomNumber = body.roomNumber ?? null;
    // Snapshot official parent phone from campus directory (ignore client-sent value)
    outpass.parentPhone = student.parentPhone?.trim() || null;
    outpass.passType = passType;
    outpass.destination = body.destination.trim();
    outpass.reason = body.reason.trim();
    outpass.departureTime = departure;
    outpass.returnTime = returnTime;
    outpass.status = OutpassStatus.PENDING;
    outpass.qrToken = randomUUID();
    outpass.createdBy = studentId;
    return outpass;
  }

  static toGateScanResponse(action: GateScanType, row: OutpassRequest, outcome: GateScanOutcome): GateScanResDto {
    return {
      actionTaken: action,
      outpass: OutpassMapper.toResponse(row),
      parentPhone: row.parentPhone ?? null,
      smsSent: outcome.smsSent,
      messageText: outcome.messageText,
    };
  }
}
