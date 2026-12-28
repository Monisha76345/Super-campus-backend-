import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { MODERATION_MESSAGES } from "../constants/moderation.constants";
import { ModerationTargetType } from "../entity/enums/moderation-target-type.enum";
import { assertCleanModerationTexts } from "../helpers/content-filter.helper";
import { ModerationDataService } from "./moderation-data.service";

@Injectable()
export class ModerationPolicyService {
  private readonly logger = new Logger(ModerationPolicyService.name);

  constructor(private readonly data: ModerationDataService) {}

  /** Rejects submissions containing prohibited abusive or explicit language across UGC modules. */
  async assertContentClean(texts: Array<string | null | undefined>): Promise<void> {
    try {
      this.logger.debug(`Checking ${texts.length} text field(s) against community content guidelines`);
      assertCleanModerationTexts(texts);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        "ModerationPolicyService.assertContentClean",
        "Could not validate your content",
      );
    }
  }

  /** Returns all user IDs in any active block relationship with `userId` (blocked by or blocking). */
  async getExcludedUserIds(namespace: string, userId: string): Promise<string[]> {
    try {
      this.logger.debug(`Loading excluded user ids from blocks for user ${userId} in namespace ${namespace}`);
      if (!userId) return [];
      const relations = await this.data.findBlockRelationsForUser(namespace, userId);
      const ids: string[] = [];
      for (const relation of relations) {
        const otherId = relation.blockerId === userId ? relation.blockedUserId : relation.blockerId;
        if (otherId) ids.push(otherId);
      }
      return Array.from(new Set(ids));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationPolicyService.getExcludedUserIds userId=${userId} namespace=${namespace}`,
        "Could not load blocked user filters",
      );
    }
  }

  async getReportedTargetIds(
    namespace: string,
    reporterId: string,
    targetType: ModerationTargetType,
  ): Promise<string[]> {
    try {
      this.logger.debug(`Loading reported ${targetType} ids for user ${reporterId} in namespace ${namespace}`);
      if (!reporterId) return [];
      return await this.data.findReportedTargetIds(namespace, reporterId, targetType);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationPolicyService.getReportedTargetIds reporterId=${reporterId} namespace=${namespace}`,
        "Could not load reported content filters",
      );
    }
  }

  async isBlockedBetween(namespace: string, userA: string, userB: string): Promise<boolean> {
    try {
      this.logger.debug(`Checking block status between ${userA} and ${userB} in namespace ${namespace}`);
      if (!userA || !userB || userA === userB) return false;
      return await this.data.isEitherBlocked(namespace, userA, userB);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationPolicyService.isBlockedBetween userA=${userA} userB=${userB} namespace=${namespace}`,
        "Could not check user block status",
      );
    }
  }

  async assertNotBlocked(namespace: string, userA: string, userB: string): Promise<void> {
    try {
      this.logger.debug(`Enforcing non-blocked interaction between ${userA} and ${userB} in namespace ${namespace}`);
      if (await this.isBlockedBetween(namespace, userA, userB)) {
        throw new HttpException(MODERATION_MESSAGES.INTERACTION_BLOCKED, HttpStatus.FORBIDDEN);
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationPolicyService.assertNotBlocked userA=${userA} userB=${userB} namespace=${namespace}`,
        "Could not verify interaction permissions",
      );
    }
  }
}
