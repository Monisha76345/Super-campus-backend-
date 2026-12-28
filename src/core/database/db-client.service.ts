import { Injectable, Logger } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantConnectionManager } from "./tenant-connection.manager";

@Injectable()
export class DbClientService {
  private readonly logger = new Logger(DbClientService.name);

  constructor(private readonly connections: TenantConnectionManager) {}

  async getEntityManager(namespace: string): Promise<EntityManager> {
    try {
      this.logger.debug(`Resolving entity manager namespace=${namespace}`);
      const dataSource = await this.connections.getDataSource(namespace);
      return dataSource.manager;
    } catch (error) {
      rethrowServiceError(error, this.logger, `DbClientService.getEntityManager namespace=${namespace}`, "Could not connect to the campus database");
    }
  }
}
