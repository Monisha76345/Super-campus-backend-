import { Injectable, Logger } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { DbClientService } from "src/core/database/db-client.service";
import { ModerationTargetType } from "../entity/enums/moderation-target-type.enum";
import { ModerationReport } from "../entity/moderation-report.model";
import { UserBlock } from "../entity/user-block.model";
import { ModerationRepository } from "../repository/moderation.repository";
import type { ModerationTransaction, ReportListFilters } from "../types/moderation.types";

@Injectable()
export class ModerationDataService {
  private readonly logger = new Logger(ModerationDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string, manager?: EntityManager): Promise<ModerationRepository> {
    try {
      this.logger.debug(`Opening moderation repository for namespace ${namespace}`);
      return new ModerationRepository(manager ?? (await this.dbClient.getEntityManager(namespace)));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.repo namespace=${namespace}`,
        "Could not connect to the campus database",
      );
    }
  }

  async transaction<T>(namespace: string, work: (tx: ModerationTransaction) => Promise<T>): Promise<T> {
    try {
      this.logger.debug(`Starting moderation transaction in namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return await manager.transaction((txManager) => work(this.toTransaction(new ModerationRepository(txManager))));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.transaction namespace=${namespace}`,
        "Could not save the moderation changes",
      );
    }
  }

  private toTransaction(repository: ModerationRepository): ModerationTransaction {
    return {
      saveReport: (row) => repository.saveReport(row),
      findReportById: (id) => repository.findReportById(id),
      saveBlock: (row) => repository.saveBlock(row),
      findBlockByPairIncludingDeleted: (campusId, blockerId, blockedUserId) =>
        repository.findBlockByPairIncludingDeleted(campusId, blockerId, blockedUserId),
    };
  }

  async saveReport(namespace: string, report: ModerationReport, manager?: EntityManager): Promise<ModerationReport> {
    try {
      this.logger.debug(`Saving moderation report ${report.id} in namespace ${namespace}`);
      return await (await this.repo(namespace, manager)).saveReport(report);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.saveReport reportId=${report.id} namespace=${namespace}`,
        "Could not save the report",
      );
    }
  }

  async findReportById(namespace: string, id: string): Promise<ModerationReport | null> {
    try {
      this.logger.debug(`Loading moderation report ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findReportById(id);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findReportById reportId=${id} namespace=${namespace}`,
        "Could not load the report",
      );
    }
  }

  async findOpenReportByReporterAndTarget(
    namespace: string,
    reporterId: string,
    targetType: ModerationTargetType,
    targetId: string,
  ): Promise<ModerationReport | null> {
    try {
      this.logger.debug(
        `Checking existing open report by ${reporterId} for ${targetType}:${targetId} in namespace ${namespace}`,
      );
      return await (await this.repo(namespace)).findOpenReportByReporterAndTarget(
        namespace,
        reporterId,
        targetType,
        targetId,
      );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findOpenReportByReporterAndTarget targetId=${targetId} namespace=${namespace}`,
        "Could not verify existing reports",
      );
    }
  }

  async findReportsPage(
    namespace: string,
    filters: ReportListFilters,
    window: PageWindow,
  ): Promise<[ModerationReport[], number]> {
    try {
      this.logger.debug(`Loading moderation reports page in namespace ${namespace}`);
      return await (await this.repo(namespace)).findReportsPage(namespace, filters, window);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findReportsPage namespace=${namespace}`,
        "Could not load moderation reports",
      );
    }
  }

  async findReportedTargetIds(
    namespace: string,
    reporterId: string,
    targetType: ModerationTargetType,
  ): Promise<string[]> {
    try {
      this.logger.debug(
        `Loading reported ${targetType} ids for user ${reporterId} in namespace ${namespace}`,
      );
      return await (await this.repo(namespace)).findReportedTargetIds(namespace, reporterId, targetType);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findReportedTargetIds reporterId=${reporterId} namespace=${namespace}`,
        "Could not load reported items",
      );
    }
  }

  async saveBlock(namespace: string, block: UserBlock, manager?: EntityManager): Promise<UserBlock> {
    try {
      this.logger.debug(`Saving user block ${block.id} in namespace ${namespace}`);
      return await (await this.repo(namespace, manager)).saveBlock(block);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.saveBlock blockId=${block.id} namespace=${namespace}`,
        "Could not block the user",
      );
    }
  }

  async findBlockByPairIncludingDeleted(
    namespace: string,
    blockerId: string,
    blockedUserId: string,
  ): Promise<UserBlock | null> {
    try {
      this.logger.debug(
        `Checking block record ${blockerId} -> ${blockedUserId} in namespace ${namespace}`,
      );
      return await (await this.repo(namespace)).findBlockByPairIncludingDeleted(
        namespace,
        blockerId,
        blockedUserId,
      );
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findBlockByPairIncludingDeleted blockerId=${blockerId} namespace=${namespace}`,
        "Could not update block status",
      );
    }
  }

  async findActiveBlockByPair(
    namespace: string,
    blockerId: string,
    blockedUserId: string,
  ): Promise<UserBlock | null> {
    try {
      this.logger.debug(
        `Checking active block ${blockerId} -> ${blockedUserId} in namespace ${namespace}`,
      );
      return await (await this.repo(namespace)).findActiveBlockByPair(namespace, blockerId, blockedUserId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findActiveBlockByPair blockerId=${blockerId} namespace=${namespace}`,
        "Could not check block status",
      );
    }
  }

  async findBlockedByUserPage(
    namespace: string,
    blockerId: string,
    window: PageWindow,
  ): Promise<[UserBlock[], number]> {
    try {
      this.logger.debug(`Loading blocked users page for ${blockerId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findBlockedByUserPage(namespace, blockerId, window);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findBlockedByUserPage blockerId=${blockerId} namespace=${namespace}`,
        "Could not load blocked users",
      );
    }
  }

  async findBlockRelationsForUser(namespace: string, userId: string): Promise<UserBlock[]> {
    try {
      this.logger.debug(`Loading block relations for user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findBlockRelationsForUser(namespace, userId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.findBlockRelationsForUser userId=${userId} namespace=${namespace}`,
        "Could not check user block settings",
      );
    }
  }

  async isEitherBlocked(namespace: string, userA: string, userB: string): Promise<boolean> {
    try {
      this.logger.debug(`Checking mutual block status between ${userA} and ${userB} in namespace ${namespace}`);
      return await (await this.repo(namespace)).isEitherBlocked(namespace, userA, userB);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.isEitherBlocked userA=${userA} userB=${userB} namespace=${namespace}`,
        "Could not verify user block status",
      );
    }
  }

  async softDeleteBlock(namespace: string, id: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`Soft deleting user block ${id} by ${actorId} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDeleteBlock(id, actorId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ModerationDataService.softDeleteBlock blockId=${id} namespace=${namespace}`,
        "Could not unblock the user",
      );
    }
  }
}
