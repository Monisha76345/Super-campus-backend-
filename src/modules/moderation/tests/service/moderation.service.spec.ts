import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpStatus } from "@nestjs/common";
import type { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ModerationAction } from "../../entity/enums/moderation-action.enum";
import { ModerationReason } from "../../entity/enums/moderation-reason.enum";
import { ModerationReportStatus } from "../../entity/enums/moderation-report-status.enum";
import { ModerationTargetType } from "../../entity/enums/moderation-target-type.enum";
import type { ModerationReport } from "../../entity/moderation-report.model";
import type { UserBlock } from "../../entity/user-block.model";
import { assertCleanModerationTexts, containsObjectionableText } from "../../helpers/content-filter.helper";
import { ModerationPolicyService } from "../../service/moderation-policy.service";
import { ModerationService } from "../../service/moderation.service";

const STUDENT_CALLER: JwtPayload = {
  sub: "user-reporter-1",
  email: "reporter@nmit.ac.in",
  roles: ["STUDENT"],
  tenantId: "nmit",
  hostelite: false,
};

const ADMIN_CALLER: JwtPayload = {
  sub: "user-admin-1",
  email: "admin@nmit.ac.in",
  roles: ["CAMPUS_ADMIN"],
  tenantId: "nmit",
  hostelite: false,
};

function createModerationTestHarness() {
  const reports = new Map<string, ModerationReport>();
  const blocks = new Map<string, UserBlock>();
  const removedTargets: string[] = [];
  const suspendedUsers: string[] = [];
  const adminNotifications: unknown[] = [];

  const data = {
    saveReport: async (_ns: string, row: ModerationReport) => {
      reports.set(row.id, { ...row });
      return row;
    },
    findReportById: async (_ns: string, id: string) => reports.get(id) ?? null,
    findOpenReportByReporterAndTarget: async (
      ns: string,
      reporterId: string,
      targetType: ModerationTargetType,
      targetId: string,
    ) => {
      for (const report of reports.values()) {
        if (
          report.campusId === ns &&
          report.reporterId === reporterId &&
          report.targetType === targetType &&
          report.targetId === targetId &&
          (report.status === ModerationReportStatus.PENDING || report.status === ModerationReportStatus.REVIEWING)
        ) {
          return report;
        }
      }
      return null;
    },
    findReportsPage: async () => [Array.from(reports.values()), reports.size] as [ModerationReport[], number],
    findReportedTargetIds: async (_ns: string, reporterId: string, targetType: ModerationTargetType) =>
      Array.from(reports.values())
        .filter(
          (r) =>
            r.reporterId === reporterId &&
            r.targetType === targetType &&
            r.status !== ModerationReportStatus.DISMISSED,
        )
        .map((r) => r.targetId),
    transaction: async (_ns: string, work: (tx: unknown) => Promise<unknown>) =>
      work({
        saveReport: async (row: ModerationReport) => {
          reports.set(row.id, { ...row });
          return row;
        },
        findReportById: async (id: string) => reports.get(id) ?? null,
        saveBlock: async (row: UserBlock) => {
          blocks.set(row.id, { ...row });
          return row;
        },
        findBlockByPairIncludingDeleted: async (campusId: string, blockerId: string, blockedUserId: string) => {
          for (const block of blocks.values()) {
            if (block.campusId === campusId && block.blockerId === blockerId && block.blockedUserId === blockedUserId) {
              return block;
            }
          }
          return null;
        },
      }),
    findActiveBlockByPair: async (ns: string, blockerId: string, blockedUserId: string) => {
      for (const block of blocks.values()) {
        if (
          block.campusId === ns &&
          block.blockerId === blockerId &&
          block.blockedUserId === blockedUserId &&
          !block.deletedAt
        ) {
          return block;
        }
      }
      return null;
    },
    findBlockedByUserPage: async (ns: string, blockerId: string) => {
      const list = Array.from(blocks.values()).filter(
        (b) => b.campusId === ns && b.blockerId === blockerId && !b.deletedAt,
      );
      return [list, list.length] as [UserBlock[], number];
    },
    findBlockRelationsForUser: async (ns: string, userId: string) =>
      Array.from(blocks.values()).filter(
        (b) => b.campusId === ns && !b.deletedAt && (b.blockerId === userId || b.blockedUserId === userId),
      ),
    isEitherBlocked: async (ns: string, userA: string, userB: string) =>
      Array.from(blocks.values()).some(
        (b) =>
          b.campusId === ns &&
          !b.deletedAt &&
          ((b.blockerId === userA && b.blockedUserId === userB) ||
            (b.blockerId === userB && b.blockedUserId === userA)),
      ),
    softDeleteBlock: async (_ns: string, id: string, actorId: string) => {
      const row = blocks.get(id);
      if (row) {
        row.deletedAt = new Date();
        row.deletedBy = actorId;
      }
    },
  };

  const tenantContext = { getTenantId: () => "nmit" };
  const userDirectory = {
    findUserDirectoryProfiles: async (_ns: string, ids: string[]) =>
      ids
        .filter((id) => id !== "missing-user")
        .map((id) => ({
          userId: id,
          loginId: `${id}@nmit.ac.in`,
          accountStatus: "active",
          photoKey: null,
          directory: {
            directoryId: `dir-${id}`,
            userId: id,
            usn: "1NT22CS001",
            fullName: `Name ${id}`,
            collegeEmail: `${id}@nmit.ac.in`,
            personalEmail: null,
            role: "STUDENT",
            status: "active",
            department: "CSE",
            batch: "2026",
            program: "BE",
          },
        })),
  };
  const users = {
    suspendAccountForModeration: async (_ns: string, targetUserId: string) => {
      suspendedUsers.push(targetUserId);
      return true;
    },
  };
  const notifications = {
    notifyRoles: async (_roles: unknown[], payload: unknown) => {
      adminNotifications.push(payload);
    },
  };
  const community = {
    getPostForModeration: async (_ns: string, postId: string) =>
      postId === "post-1"
        ? { exists: true, targetAuthorId: "user-abuser-1", parentTargetId: null, contentSnapshot: "Abusive post" }
        : { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null },
    getCommentForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    removePostForModeration: async (_ns: string, postId: string) => {
      removedTargets.push(`POST:${postId}`);
      return true;
    },
    removeCommentForModeration: async () => false,
  };
  const stories = {
    getStoryForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    removeStoryForModeration: async () => false,
  };
  const chat = {
    getMessageForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    removeMessageForModeration: async () => false,
  };
  const connect = {
    getClubForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    getEventForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    getOpportunityForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    removeClubForModeration: async () => false,
    removeEventForModeration: async () => false,
    removeOpportunityForModeration: async () => false,
  };
  const marketplace = {
    getItemForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    removeItemForModeration: async () => false,
  };
  const projects = {
    getProjectForModeration: async () => ({ exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null }),
    removeProjectForModeration: async () => false,
  };

  const service = new ModerationService(
    data as never,
    tenantContext as never,
    userDirectory as never,
    users as never,
    notifications as never,
    community as never,
    stories as never,
    chat as never,
    connect as never,
    marketplace as never,
    projects as never,
  );

  const policyService = new ModerationPolicyService(data as never);
  return { service, policyService, removedTargets, suspendedUsers, adminNotifications };
}

describe("Content moderation filter", () => {
  it("allows benign campus content without false positives", () => {
    const safeInputs = [
      "Can anyone share DBMS assignment notes for tomorrow's class?",
      "Outpass approved for weekend trip home",
      "Selling scientific calculator and basketball shoes",
      "Pass the IEEE club update to analytics team",
      "Scunthorpe and basement study rooms open",
    ];
    for (const input of safeInputs) {
      assert.equal(containsObjectionableText(input), false);
    }
    assert.doesNotThrow(() => assertCleanModerationTexts(safeInputs));
  });

  it("detects profanity, slurs, and obfuscated abuse", () => {
    const abusiveInputs = [
      "You are a fucking idiot",
      "sh1t service",
      "b!tch",
      "fuuuuck",
      "k1ll yourself",
      "send nudes",
    ];
    for (const input of abusiveInputs) {
      assert.equal(containsObjectionableText(input), true);
      assert.throws(() => assertCleanModerationTexts([input]), (err: { getStatus?: () => number }) => {
        return err.getStatus?.() === HttpStatus.BAD_REQUEST;
      });
    }
  });
});

describe("ModerationService", () => {
  it("creates a report, prevents duplicates, auto-blocks author, and notifies admins", async () => {
    const { service, policyService, adminNotifications } = createModerationTestHarness();

    const created = await service.createReport(STUDENT_CALLER, {
      targetType: ModerationTargetType.POST,
      targetId: "post-1",
      reason: ModerationReason.HARASSMENT,
      details: "Targeted harassment",
      blockUser: true,
    });

    assert.equal(created.status, ModerationReportStatus.PENDING);
    assert.equal(created.targetAuthorId, "user-abuser-1");
    assert.equal(created.contentSnapshot, "Abusive post");
    assert.equal(adminNotifications.length, 1);

    const excluded = await policyService.getExcludedUserIds("nmit", STUDENT_CALLER.sub);
    assert.deepEqual(excluded, ["user-abuser-1"]);

    await assert.rejects(
      () =>
        service.createReport(STUDENT_CALLER, {
          targetType: ModerationTargetType.POST,
          targetId: "post-1",
          reason: ModerationReason.SPAM,
        }),
      (err: { getStatus?: () => number }) => err.getStatus?.() === HttpStatus.CONFLICT,
    );
  });

  it("enforces admin role and executes content removal and user suspension", async () => {
    const { service, removedTargets, suspendedUsers } = createModerationTestHarness();

    const report = await service.createReport(STUDENT_CALLER, {
      targetType: ModerationTargetType.POST,
      targetId: "post-1",
      reason: ModerationReason.HATE_SPEECH,
    });

    await assert.rejects(
      () =>
        service.resolveReport(STUDENT_CALLER, report.id, {
          status: ModerationReportStatus.ACTION_TAKEN,
          actionTaken: ModerationAction.CONTENT_REMOVED,
        }),
      (err: { getStatus?: () => number }) => err.getStatus?.() === HttpStatus.FORBIDDEN,
    );

    const resolvedContent = await service.resolveReport(ADMIN_CALLER, report.id, {
      status: ModerationReportStatus.ACTION_TAKEN,
      actionTaken: ModerationAction.CONTENT_REMOVED,
      resolutionNotes: "Removed for policy violation",
    });

    assert.equal(resolvedContent.status, ModerationReportStatus.ACTION_TAKEN);
    assert.deepEqual(removedTargets, ["POST:post-1"]);

    const userReport = await service.createReport(STUDENT_CALLER, {
      targetType: ModerationTargetType.USER,
      targetId: "user-abuser-1",
      reason: ModerationReason.HARASSMENT,
    });

    await service.resolveReport(ADMIN_CALLER, userReport.id, {
      status: ModerationReportStatus.ACTION_TAKEN,
      actionTaken: ModerationAction.USER_SUSPENDED,
    });
    assert.deepEqual(suspendedUsers, ["user-abuser-1"]);
  });

  it("supports blocking, unblocking, and restoring blocks without duplicates", async () => {
    const { service, policyService } = createModerationTestHarness();

    await assert.rejects(
      () => service.blockUser(STUDENT_CALLER, { blockedUserId: STUDENT_CALLER.sub }),
      (err: { getStatus?: () => number }) => err.getStatus?.() === HttpStatus.BAD_REQUEST,
    );

    const block1 = await service.blockUser(STUDENT_CALLER, {
      blockedUserId: "user-abuser-2",
      reason: "Spam",
    });
    assert.equal(block1.blockedUserId, "user-abuser-2");
    assert.equal(await policyService.isBlockedBetween("nmit", "user-abuser-2", STUDENT_CALLER.sub), true);

    const unblocked = await service.unblockUser(STUDENT_CALLER, "user-abuser-2");
    assert.equal(unblocked.unblocked, true);
    assert.equal(await policyService.isBlockedBetween("nmit", "user-abuser-2", STUDENT_CALLER.sub), false);

    const block2 = await service.blockUser(STUDENT_CALLER, {
      blockedUserId: "user-abuser-2",
      reason: "Repeat spam",
    });
    assert.equal(block2.id, block1.id);
    assert.equal(block2.reason, "Repeat spam");
    assert.equal(await policyService.isBlockedBetween("nmit", "user-abuser-2", STUDENT_CALLER.sub), true);
  });
});
