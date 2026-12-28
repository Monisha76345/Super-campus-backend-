import type { UserDirectoryProfile } from "src/modules/user/types/user-directory.types";
import type { ModerationAction } from "../entity/enums/moderation-action.enum";
import type { ModerationReportStatus } from "../entity/enums/moderation-report-status.enum";
import type { ModerationTargetType } from "../entity/enums/moderation-target-type.enum";
import type { ModerationReport } from "../entity/moderation-report.model";
import type { UserBlock } from "../entity/user-block.model";

export interface ReportListFilters {
  status?: ModerationReportStatus;
  targetType?: ModerationTargetType;
  reporterId?: string;
}

export interface ModerationTargetSummary {
  exists: boolean;
  targetAuthorId: string | null;
  parentTargetId: string | null;
  contentSnapshot: string | null;
}

export interface BlockRelations {
  blockedUserIds: string[];
  blockedByUserIds: string[];
  excludedUserIds: string[];
}

export interface ModerationReportViewContext {
  profilesByUserId: Map<string, UserDirectoryProfile>;
}

export interface UserBlockViewContext {
  profile: UserDirectoryProfile | undefined;
}

export interface ModerationActionOutcome {
  actionApplied: ModerationAction;
}

export interface ModerationTransaction {
  saveReport(row: ModerationReport): Promise<ModerationReport>;
  findReportById(id: string): Promise<ModerationReport | null>;
  saveBlock(row: UserBlock): Promise<UserBlock>;
  findBlockByPairIncludingDeleted(campusId: string, blockerId: string, blockedUserId: string): Promise<UserBlock | null>;
}
