import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ExecutionContext, HttpException, HttpStatus } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RolesGuard } from "src/core/auth/guards/roles.guard";
import { ROLES } from "src/core/common/constants/roles";
import { OutpassController } from "../../controller/outpass.controller";
import { GateScanType } from "../../entity/enums/gate-scan-type.enum";
import { OutpassStatus } from "../../entity/enums/outpass-status.enum";
import { PassType } from "../../entity/enums/pass-type.enum";
import { OutpassRequest } from "../../entity/outpass.model";
import { OutpassService } from "../../service/outpass.service";

function makeOutpass(overrides: Partial<OutpassRequest> = {}): OutpassRequest {
  const row = new OutpassRequest();
  row.id = overrides.id ?? "11111111-1111-4111-8111-111111111111";
  row.studentId = overrides.studentId ?? "student-1";
  row.studentName = overrides.studentName ?? "Test Student";
  row.usn = overrides.usn ?? "1NT21CS001";
  row.roomNumber = overrides.roomNumber ?? "B-101";
  row.parentPhone = overrides.parentPhone ?? null;
  row.passType = overrides.passType ?? PassType.OUTPASS;
  row.destination = overrides.destination ?? "City Center";
  row.reason = overrides.reason ?? "Errands";
  row.departureTime = overrides.departureTime ?? new Date(Date.now() - 60 * 60 * 1000);
  row.returnTime = overrides.returnTime ?? new Date(Date.now() + 2 * 60 * 60 * 1000);
  row.status = overrides.status ?? OutpassStatus.PENDING;
  row.reviewedBy = overrides.reviewedBy ?? null;
  row.reviewedAt = overrides.reviewedAt ?? null;
  row.rejectionReason = overrides.rejectionReason ?? null;
  row.actualExitTime = overrides.actualExitTime ?? null;
  row.actualEntryTime = overrides.actualEntryTime ?? null;
  row.qrToken = overrides.qrToken !== undefined ? overrides.qrToken : "22222222-2222-4222-8222-222222222222";
  row.createdAt = overrides.createdAt ?? new Date();
  row.updatedAt = overrides.updatedAt ?? new Date();
  return row;
}

function createOutpassTestHarness(initialRows: OutpassRequest[] = []) {
  const rows = new Map<string, OutpassRequest>(initialRows.map((r) => [r.id, r]));

  const data = {
    save: async (_ns: string, row: OutpassRequest) => {
      rows.set(row.id, row);
      return row;
    },
    findById: async (_ns: string, id: string) => rows.get(id) ?? null,
    findByQrToken: async (_ns: string, qrToken: string) => {
      for (const row of rows.values()) {
        if (row.qrToken === qrToken) return row;
      }
      return null;
    },
  };

  const service = new OutpassService(
    data as never,
    {} as never,
    { getTenantId: () => "nmit" } as never,
    {
      sendExitAlert: async () => ({ success: false, text: "Exit logged" }),
      sendEntryAlert: async () => ({ success: false, text: "Entry logged" }),
    } as never,
    { notify: async () => undefined, notifyRoles: async () => undefined } as never,
  );

  return { service, rows };
}

function makeGateScanContext(roles: string[]): ExecutionContext {
  return {
    getHandler: () => OutpassController.prototype.gateScan,
    getClass: () => OutpassController,
    switchToHttp: () => ({
      getRequest: () => ({
        user: { sub: "actor-1", email: "actor@nmit.ac.in", roles, tenantId: "nmit" },
      }),
    }),
  } as unknown as ExecutionContext;
}

describe("OutpassService QR security & gate scan", () => {
  it("1. Valid QR token + APPROVED + EXIT = ACTIVE", async () => {
    const pass = makeOutpass({ status: OutpassStatus.APPROVED });
    const { service } = createOutpassTestHarness([pass]);

    const res = await service.gateScan("warden-1", {
      qrToken: pass.qrToken!,
      scanType: GateScanType.EXIT,
    });

    assert.equal(res.actionTaken, GateScanType.EXIT);
    assert.equal(res.outpass.status, OutpassStatus.ACTIVE);
    assert.ok(res.outpass.actualExitTime);
  });

  it("2. Valid QR token + ACTIVE + ENTRY = COMPLETED when on time", async () => {
    const pass = makeOutpass({
      status: OutpassStatus.ACTIVE,
      returnTime: new Date(Date.now() + 60 * 60 * 1000),
    });
    const { service } = createOutpassTestHarness([pass]);

    const res = await service.gateScan("warden-1", {
      qrToken: pass.qrToken!,
      scanType: GateScanType.ENTRY,
    });

    assert.equal(res.actionTaken, GateScanType.ENTRY);
    assert.equal(res.outpass.status, OutpassStatus.COMPLETED);
    assert.ok(res.outpass.actualEntryTime);
  });

  it("3. Valid QR token + ACTIVE + ENTRY = OVERDUE when late", async () => {
    const pass = makeOutpass({
      status: OutpassStatus.ACTIVE,
      returnTime: new Date(Date.now() - 60 * 60 * 1000),
    });
    const { service } = createOutpassTestHarness([pass]);

    const res = await service.gateScan("warden-1", {
      qrToken: pass.qrToken!,
      scanType: GateScanType.ENTRY,
    });

    assert.equal(res.actionTaken, GateScanType.ENTRY);
    assert.equal(res.outpass.status, OutpassStatus.OVERDUE);
  });

  it("4. Database ID submitted as qrToken is rejected", async () => {
    const pass = makeOutpass({ status: OutpassStatus.APPROVED });
    const { service } = createOutpassTestHarness([pass]);

    await assert.rejects(
      () => service.gateScan("warden-1", { qrToken: pass.id, scanType: GateScanType.EXIT }),
      (err: unknown) => err instanceof HttpException && err.getStatus() === HttpStatus.NOT_FOUND,
    );
  });

  it("5. Invalid or empty QR token is rejected", async () => {
    const pass = makeOutpass({ status: OutpassStatus.APPROVED });
    const { service } = createOutpassTestHarness([pass]);

    await assert.rejects(
      () => service.gateScan("warden-1", { qrToken: "non-existent-token" }),
      (err: unknown) => err instanceof HttpException && err.getStatus() === HttpStatus.NOT_FOUND,
    );

    await assert.rejects(
      () => service.gateScan("warden-1", { qrToken: "   " }),
      (err: unknown) => err instanceof HttpException && err.getStatus() === HttpStatus.BAD_REQUEST,
    );
  });

  it("10. Legacy PENDING request with null qrToken receives a UUID when approved", async () => {
    const pass = makeOutpass({ status: OutpassStatus.PENDING, qrToken: null });
    const { service, rows } = createOutpassTestHarness([pass]);

    const res = await service.review("warden-1", pass.id, { status: "APPROVED" as never });

    assert.equal(res.status, OutpassStatus.APPROVED);
    assert.ok(res.qrToken);
    assert.match(res.qrToken, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    assert.equal(rows.get(pass.id)?.qrToken, res.qrToken);
  });

  it("11. Existing valid qrToken is not regenerated during approval", async () => {
    const existingToken = "33333333-3333-4333-8333-333333333333";
    const pass = makeOutpass({ status: OutpassStatus.PENDING, qrToken: existingToken });
    const { service } = createOutpassTestHarness([pass]);

    const res = await service.review("warden-1", pass.id, { status: "APPROVED" as never });

    assert.equal(res.qrToken, existingToken);
  });
});

describe("OutpassController.gateScan role authorization", () => {
  const guard = new RolesGuard(new Reflector());

  it("6. STUDENT accessing gate-scan is forbidden", () => {
    assert.throws(
      () => guard.canActivate(makeGateScanContext([ROLES.STUDENT])),
      (err: unknown) => err instanceof HttpException && err.getStatus() === HttpStatus.FORBIDDEN,
    );
  });

  it("7. WARDEN accessing gate-scan is permitted", () => {
    assert.equal(guard.canActivate(makeGateScanContext([ROLES.WARDEN])), true);
  });

  it("8. CAMPUS_ADMIN accessing gate-scan is permitted", () => {
    assert.equal(guard.canActivate(makeGateScanContext([ROLES.CAMPUS_ADMIN])), true);
  });

  it("9. SUPER_ADMIN accessing gate-scan is permitted", () => {
    assert.equal(guard.canActivate(makeGateScanContext([ROLES.SUPER_ADMIN])), true);
  });
});

