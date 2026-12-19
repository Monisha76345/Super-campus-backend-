import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DbClientService } from "src/core/database/db-client.service";
import { ADMIN_OUTPASS_LIST_LIMIT } from "../constants/outpass.constants";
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

  async findByStudentId(namespace: string, studentId: string): Promise<OutpassRequest[]> {
    try {
      this.logger.debug(`Finding outpasses of student ${studentId} on ${namespace}`);
      return await (await this.repo(namespace)).findByStudentId(studentId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `OutpassDataService.findByStudentId studentId=${studentId} namespace=${namespace}`,
        "Could not load your outpass requests",
      );
    }
  }

  async findAll(namespace: string, limit = ADMIN_OUTPASS_LIST_LIMIT): Promise<OutpassRequest[]> {
    try {
      this.logger.debug(`Finding latest ${limit} outpasses on ${namespace}`);
      return await (await this.repo(namespace)).findAll(limit);
    } catch (error) {
      rethrowServiceError(error, this.logger, `OutpassDataService.findAll limit=${limit} namespace=${namespace}`, "Could not load the outpass requests");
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
