import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { PageWindow } from "src/core/common/types/pagination.types";
import { DbClientService } from "src/core/database/db-client.service";
import { OutpassRequest } from "../entity/outpass.model";
import { OutpassRepository } from "../repository/outpass.repository";

@Injectable()
export class OutpassDataService {
  private readonly logger = new Logger(OutpassDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<OutpassRepository> {
    try {
      this.logger.debug(`Opening outpass repository on ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new OutpassRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassDataService.repo namespace=${namespace}`, "Could not connect to the campus database");
    }
  }

  async save(namespace: string, row: OutpassRequest): Promise<OutpassRequest> {
    try {
      this.logger.debug(`Saving outpass ${row.id} on ${namespace}`);
      return await (await this.repo(namespace)).save(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassDataService.save outpassId=${row.id} namespace=${namespace}`, "Could not save the outpass");
    }
  }

  async findById(namespace: string, id: string): Promise<OutpassRequest | null> {
    try {
      this.logger.debug(`Finding outpass ${id} on ${namespace}`);
      return await (await this.repo(namespace)).findById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassDataService.findById outpassId=${id} namespace=${namespace}`, "Could not load the outpass");
    }
  }

  async findPageByStudentId(namespace: string, studentId: string, window: PageWindow): Promise<[OutpassRequest[], number]> {
    try {
      this.logger.debug(`Finding outpasses of student ${studentId} on ${namespace} (skip=${window.skip}, take=${window.take})`);
      return await (await this.repo(namespace)).findPageByStudentId(studentId, window);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OutpassDataService.findPageByStudentId studentId=${studentId} namespace=${namespace}`,
        "Could not load your outpass requests",
      );
    }
  }

  async findPage(namespace: string, window: PageWindow): Promise<[OutpassRequest[], number]> {
    try {
      this.logger.debug(`Finding outpasses on ${namespace} (skip=${window.skip}, take=${window.take})`);
      return await (await this.repo(namespace)).findPage(window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassDataService.findPage namespace=${namespace}`, "Could not load the outpass requests");
    }
  }

  async findByQrTokenOrId(namespace: string, token: string): Promise<OutpassRequest | null> {
    try {
      this.logger.debug(`Finding outpass by scanned QR code on ${namespace}`);
      return await (await this.repo(namespace)).findByQrTokenOrId(token);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassDataService.findByQrTokenOrId namespace=${namespace}`, "Could not load the scanned outpass");
    }
  }
}
