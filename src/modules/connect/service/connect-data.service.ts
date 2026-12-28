import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { DbClientService } from "src/core/database/db-client.service";
import { ConnectRepository } from "../repository/connect.repository";
import { CampusEvent } from "../entity/campus-event.model";
import { CampusClub } from "../entity/campus-club.model";
import { CampusOpportunity } from "../entity/campus-opportunity.model";
import { CampusConnection } from "../entity/campus-connection.model";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { OpportunityType } from "../entity/enums/opportunity-type.enum";
import type { ConnectFeedExclusionFilter } from "../types/connect.types";

@Injectable()
export class ConnectDataService {
  private readonly logger = new Logger(ConnectDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<ConnectRepository> {
    try {
      this.logger.debug(`Opening connect repository for namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new ConnectRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.repo namespace=${namespace}`, "Could not connect to the campus database");
    }
  }

  async findEventsPage(
    namespace: string,
    window: PageWindow,
    exclusions?: ConnectFeedExclusionFilter,
  ): Promise<[CampusEvent[], number]> {
    try {
      this.logger.debug(`Loading campus events in namespace ${namespace} (skip=${window.skip}, take=${window.take})`);
      return await (await this.repo(namespace)).findEventsPage(window, exclusions);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findEventsPage namespace=${namespace}`, "Could not load events");
    }
  }

  async createEvent(namespace: string, event: CampusEvent): Promise<CampusEvent> {
    try {
      this.logger.debug(`Saving campus event ${event.id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).createEvent(event);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.createEvent eventId=${event.id} namespace=${namespace}`, "Could not publish the event");
    }
  }

  async findEventById(namespace: string, id: string): Promise<CampusEvent | null> {
    try {
      this.logger.debug(`Loading campus event ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findEventById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findEventById eventId=${id} namespace=${namespace}`, "Could not load the event");
    }
  }

  async deleteEvent(namespace: string, id: string): Promise<void> {
    try {
      this.logger.debug(`Deleting campus event ${id} in namespace ${namespace}`);
      await (await this.repo(namespace)).deleteEvent(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.deleteEvent eventId=${id} namespace=${namespace}`, "Could not remove the event");
    }
  }

  async findActiveClubsPage(
    namespace: string,
    window: PageWindow,
    exclusions?: ConnectFeedExclusionFilter,
  ): Promise<[CampusClub[], number]> {
    try {
      this.logger.debug(`Loading active clubs in namespace ${namespace} (skip=${window.skip}, take=${window.take})`);
      return await (await this.repo(namespace)).findActiveClubsPage(window, exclusions);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findActiveClubsPage namespace=${namespace}`, "Could not load clubs");
    }
  }

  async findClubLeaders(namespace: string): Promise<CampusClub[]> {
    try {
      this.logger.debug(`Loading club leads in namespace ${namespace}`);
      return await (await this.repo(namespace)).findClubLeaders();
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findClubLeaders namespace=${namespace}`, "Could not load club leads");
    }
  }

  async findClubById(namespace: string, id: string): Promise<CampusClub | null> {
    try {
      this.logger.debug(`Loading club ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findClubById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findClubById clubId=${id} namespace=${namespace}`, "Could not load the club");
    }
  }

  async saveClub(namespace: string, club: CampusClub): Promise<CampusClub> {
    try {
      this.logger.debug(`Saving club ${club.id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveClub(club);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.saveClub clubId=${club.id} namespace=${namespace}`, "Could not save the club");
    }
  }

  async saveClubs(namespace: string, clubs: CampusClub[]): Promise<CampusClub[]> {
    try {
      this.logger.debug(`Saving ${clubs.length} clubs in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveClubs(clubs);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.saveClubs namespace=${namespace}`, "Could not save the clubs");
    }
  }

  async findOpportunitiesPage(
    namespace: string,
    type: OpportunityType | undefined,
    window: PageWindow,
    exclusions?: ConnectFeedExclusionFilter,
  ): Promise<[CampusOpportunity[], number]> {
    try {
      this.logger.debug(`Loading opportunities in namespace ${namespace} type=${type} (skip=${window.skip}, take=${window.take})`);
      return await (await this.repo(namespace)).findOpportunitiesPage(type, window, exclusions);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findOpportunitiesPage namespace=${namespace}`, "Could not load opportunities");
    }
  }

  async findOpportunityById(namespace: string, id: string): Promise<CampusOpportunity | null> {
    try {
      this.logger.debug(`Loading opportunity ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findOpportunityById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findOpportunityById opportunityId=${id} namespace=${namespace}`, "Could not load the opportunity");
    }
  }

  async deleteOpportunity(namespace: string, id: string): Promise<void> {
    try {
      this.logger.debug(`Deleting opportunity ${id} in namespace ${namespace}`);
      await (await this.repo(namespace)).deleteOpportunity(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.deleteOpportunity opportunityId=${id} namespace=${namespace}`, "Could not remove the opportunity");
    }
  }

  async createOpportunity(namespace: string, opportunity: CampusOpportunity): Promise<CampusOpportunity> {
    try {
      this.logger.debug(`Saving opportunity ${opportunity.id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).createOpportunity(opportunity);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.createOpportunity opportunityId=${opportunity.id} namespace=${namespace}`, "Could not publish the opportunity");
    }
  }

  async findConnection(
    namespace: string,
    requesterId: string,
    receiverId: string,
  ): Promise<CampusConnection | null> {
    try {
      this.logger.debug(`Loading connection between ${requesterId} and ${receiverId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findConnection(requesterId, receiverId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findConnection requesterId=${requesterId} receiverId=${receiverId} namespace=${namespace}`, "Could not load the connection");
    }
  }

  async saveConnection(
    namespace: string,
    connection: CampusConnection,
  ): Promise<CampusConnection> {
    try {
      this.logger.debug(`Saving connection ${connection.id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveConnection(connection);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.saveConnection connectionId=${connection.id} namespace=${namespace}`, "Could not save the connection");
    }
  }

  async findConnectionsForUser(
    namespace: string,
    userId: string,
  ): Promise<CampusConnection[]> {
    try {
      this.logger.debug(`Loading connections of user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findConnectionsForUser(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findConnectionsForUser userId=${userId} namespace=${namespace}`, "Could not load connections");
    }
  }

  async findAcceptedConnectionsForUser(
    namespace: string,
    userId: string,
  ): Promise<CampusConnection[]> {
    try {
      this.logger.debug(`Loading accepted connections of user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findAcceptedConnectionsForUser(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findAcceptedConnectionsForUser userId=${userId} namespace=${namespace}`, "Could not load connections");
    }
  }

  async findAcceptedConnectionsPageForUser(
    namespace: string,
    userId: string,
    window: PageWindow,
  ): Promise<[CampusConnection[], number]> {
    try {
      this.logger.debug(`Loading accepted connections of user ${userId} in namespace ${namespace} (skip=${window.skip}, take=${window.take})`);
      return await (await this.repo(namespace)).findAcceptedConnectionsPageForUser(userId, window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findAcceptedConnectionsPageForUser userId=${userId} namespace=${namespace}`, "Could not load connections");
    }
  }

  async findPendingRequestsPageForReceiver(
    namespace: string,
    receiverUserId: string,
    window: PageWindow,
  ): Promise<[CampusConnection[], number]> {
    try {
      this.logger.debug(`Loading incoming requests of user ${receiverUserId} in namespace ${namespace} (skip=${window.skip}, take=${window.take})`);
      return await (await this.repo(namespace)).findPendingRequestsPageForReceiver(receiverUserId, window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findPendingRequestsPageForReceiver userId=${receiverUserId} namespace=${namespace}`, "Could not load connection requests");
    }
  }

  async findConnectionById(
    namespace: string,
    id: string,
  ): Promise<CampusConnection | null> {
    try {
      this.logger.debug(`Loading connection ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findConnectionById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findConnectionById connectionId=${id} namespace=${namespace}`, "Could not load the connection request");
    }
  }

  async updateConnectionStatus(
    namespace: string,
    id: string,
    status: ConnectionStatus,
  ): Promise<CampusConnection | null> {
    try {
      this.logger.debug(`Setting connection ${id} to ${status} in namespace ${namespace}`);
      return await (await this.repo(namespace)).updateConnectionStatus(id, status);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.updateConnectionStatus connectionId=${id} namespace=${namespace}`, "Could not update the connection request");
    }
  }
}
