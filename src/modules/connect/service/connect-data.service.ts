import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DbClientService } from "src/core/database/db-client.service";
import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { ConnectRepository } from "../repository/connect.repository";
import { CampusEvent } from "../entity/campus-event.model";
import { CampusClub } from "../entity/campus-club.model";
import { CampusOpportunity } from "../entity/campus-opportunity.model";
import { CampusConnection } from "../entity/campus-connection.model";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { EventStatus } from "../entity/enums/event-status.enum";
import { OpportunityType } from "../entity/enums/opportunity-type.enum";
import type { ConnectionMemberRecord, MemberRecord, MemberSearchFilter } from "../types/connect.types";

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

  async findEvents(namespace: string, status?: EventStatus): Promise<CampusEvent[]> {
    try {
      this.logger.debug(`Loading campus events in namespace ${namespace} status=${status}`);
      return await (await this.repo(namespace)).findEvents(status);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findEvents namespace=${namespace}`, "Could not load events");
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

  async findActiveClubs(namespace: string): Promise<CampusClub[]> {
    try {
      this.logger.debug(`Loading active clubs in namespace ${namespace}`);
      return await (await this.repo(namespace)).findActiveClubs();
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findActiveClubs namespace=${namespace}`, "Could not load clubs");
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

  async findOpportunities(namespace: string, type?: OpportunityType): Promise<CampusOpportunity[]> {
    try {
      this.logger.debug(`Loading opportunities in namespace ${namespace} type=${type}`);
      return await (await this.repo(namespace)).findOpportunities(type);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findOpportunities namespace=${namespace}`, "Could not load opportunities");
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

  async findCreatorRecords(namespace: string, userIds: string[]): Promise<MemberRecord[]> {
    try {
      this.logger.debug(`Loading ${userIds.length} creator profiles in namespace ${namespace}`);
      return await (await this.repo(namespace)).findCreatorRecords(userIds);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findCreatorRecords namespace=${namespace}`, "Could not load opportunity creators");
    }
  }

  async findPlacementAdminRecord(namespace: string, roles: DirectoryRole[], lookupLimit: number): Promise<MemberRecord | null> {
    try {
      this.logger.debug(`Loading placement admin in namespace ${namespace}`);
      return await (await this.repo(namespace)).findPlacementAdminRecord(roles, lookupLimit);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findPlacementAdminRecord namespace=${namespace}`, "Could not load the placement admin");
    }
  }

  async searchMembers(namespace: string, filter: MemberSearchFilter): Promise<MemberRecord[]> {
    try {
      this.logger.debug(`Searching members in namespace ${namespace} filter=${JSON.stringify(filter)}`);
      return await (await this.repo(namespace)).searchMembers(filter);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.searchMembers namespace=${namespace}`, "Could not load members");
    }
  }

  async findMemberById(namespace: string, userId: string): Promise<MemberRecord | null> {
    try {
      this.logger.debug(`Loading member ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findMemberById(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findMemberById userId=${userId} namespace=${namespace}`, "Could not load the member");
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

  async findIncomingRequests(
    namespace: string,
    receiverUserId: string,
  ): Promise<ConnectionMemberRecord[]> {
    try {
      this.logger.debug(`Loading incoming requests of user ${receiverUserId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findIncomingRequests(receiverUserId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findIncomingRequests userId=${receiverUserId} namespace=${namespace}`, "Could not load connection requests");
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

  async findAcceptedConnections(
    namespace: string,
    userId: string,
  ): Promise<ConnectionMemberRecord[]> {
    try {
      this.logger.debug(`Loading connection network of user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findAcceptedConnections(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectDataService.findAcceptedConnections userId=${userId} namespace=${namespace}`, "Could not load your connections");
    }
  }
}
