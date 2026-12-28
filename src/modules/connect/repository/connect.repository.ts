import { EntityManager } from "typeorm";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { CampusEvent } from "../entity/campus-event.model";
import { CampusClub } from "../entity/campus-club.model";
import { CampusOpportunity } from "../entity/campus-opportunity.model";
import { CampusConnection } from "../entity/campus-connection.model";
import { ClubStatus } from "../entity/enums/club-status.enum";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { OpportunityType } from "../entity/enums/opportunity-type.enum";
import type { ConnectFeedExclusionFilter } from "../types/connect.types";

export class ConnectRepository {
  constructor(private readonly manager: EntityManager) {}

  async findEventsPage(window: PageWindow, exclusions?: ConnectFeedExclusionFilter): Promise<[CampusEvent[], number]> {
    const qb = this.manager
      .getRepository(CampusEvent)
      .createQueryBuilder("e");

    if (exclusions?.excludedCreatorIds?.length) {
      qb.andWhere("e.createdBy NOT IN (:...excludedCreatorIds)", {
        excludedCreatorIds: exclusions.excludedCreatorIds,
      });
    }
    if (exclusions?.excludedTargetIds?.length) {
      qb.andWhere("e.id NOT IN (:...excludedTargetIds)", {
        excludedTargetIds: exclusions.excludedTargetIds,
      });
    }

    return qb
      .orderBy("e.startsAt", "ASC")
      .addOrderBy("e.id", "ASC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }

  async createEvent(event: CampusEvent): Promise<CampusEvent> {
    return this.manager.getRepository(CampusEvent).save(event);
  }

  async findEventById(id: string): Promise<CampusEvent | null> {
    return this.manager.getRepository(CampusEvent).findOne({ where: { id } });
  }

  /** Hard delete: `campus_event` has no soft-delete column (`deletedAt`). */
  async deleteEvent(id: string): Promise<void> {
    await this.manager.getRepository(CampusEvent).delete(id);
  }

  async findActiveClubsPage(
    window: PageWindow,
    exclusions?: ConnectFeedExclusionFilter,
  ): Promise<[CampusClub[], number]> {
    const qb = this.manager
      .getRepository(CampusClub)
      .createQueryBuilder("c")
      .where("c.status = :status", { status: ClubStatus.ACTIVE });

    if (exclusions?.excludedCreatorIds?.length) {
      qb.andWhere("c.createdBy NOT IN (:...excludedCreatorIds)", {
        excludedCreatorIds: exclusions.excludedCreatorIds,
      });
    }
    if (exclusions?.excludedTargetIds?.length) {
      qb.andWhere("c.id NOT IN (:...excludedTargetIds)", {
        excludedTargetIds: exclusions.excludedTargetIds,
      });
    }

    return qb
      .orderBy("c.memberCount", "DESC")
      .addOrderBy("c.id", "ASC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }

  async findClubLeaders(): Promise<CampusClub[]> {
    return this.manager.getRepository(CampusClub).find({ select: ["leadUserId", "name"] });
  }

  async findClubById(id: string): Promise<CampusClub | null> {
    return this.manager.getRepository(CampusClub).findOne({
      where: { id },
    });
  }

  async saveClub(club: CampusClub): Promise<CampusClub> {
    return this.manager.getRepository(CampusClub).save(club);
  }

  async saveClubs(clubs: CampusClub[]): Promise<CampusClub[]> {
    return this.manager.getRepository(CampusClub).save(clubs);
  }

  async findOpportunitiesPage(
    type: OpportunityType | undefined,
    window: PageWindow,
    exclusions?: ConnectFeedExclusionFilter,
  ): Promise<[CampusOpportunity[], number]> {
    const qb = this.manager.getRepository(CampusOpportunity).createQueryBuilder("o");
    if (type) {
      qb.andWhere("o.type = :type", { type });
    }
    if (exclusions?.excludedCreatorIds?.length) {
      qb.andWhere("o.createdBy NOT IN (:...excludedCreatorIds)", {
        excludedCreatorIds: exclusions.excludedCreatorIds,
      });
    }
    if (exclusions?.excludedTargetIds?.length) {
      qb.andWhere("o.id NOT IN (:...excludedTargetIds)", {
        excludedTargetIds: exclusions.excludedTargetIds,
      });
    }
    return qb
      .orderBy("o.createdAt", "DESC")
      .addOrderBy("o.id", "ASC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }

  async findOpportunityById(id: string): Promise<CampusOpportunity | null> {
    return this.manager.getRepository(CampusOpportunity).findOne({ where: { id } });
  }

  /** Hard delete: `campus_opportunity` has no soft-delete column (`deletedAt`). */
  async deleteOpportunity(id: string): Promise<void> {
    await this.manager.getRepository(CampusOpportunity).delete(id);
  }

  async createOpportunity(opportunity: CampusOpportunity): Promise<CampusOpportunity> {
    return this.manager.getRepository(CampusOpportunity).save(opportunity);
  }

  async findConnection(
    requesterId: string,
    receiverId: string,
  ): Promise<CampusConnection | null> {
    return this.manager.getRepository(CampusConnection).findOne({
      where: [
        { requesterUserId: requesterId, receiverUserId: receiverId },
        { requesterUserId: receiverId, receiverUserId: requesterId },
      ],
    });
  }

  async saveConnection(connection: CampusConnection): Promise<CampusConnection> {
    return this.manager.getRepository(CampusConnection).save(connection);
  }

  async findConnectionsForUser(userId: string): Promise<CampusConnection[]> {
    return this.manager.getRepository(CampusConnection).find({
      where: [
        { requesterUserId: userId },
        { receiverUserId: userId },
      ],
    });
  }

  async findAcceptedConnectionsForUser(userId: string): Promise<CampusConnection[]> {
    return this.manager.getRepository(CampusConnection).find({
      where: [
        { requesterUserId: userId, status: ConnectionStatus.ACCEPTED },
        { receiverUserId: userId, status: ConnectionStatus.ACCEPTED },
      ],
    });
  }

  async findAcceptedConnectionsPageForUser(userId: string, window: PageWindow): Promise<[CampusConnection[], number]> {
    return this.manager.getRepository(CampusConnection).findAndCount({
      where: [
        { requesterUserId: userId, status: ConnectionStatus.ACCEPTED },
        { receiverUserId: userId, status: ConnectionStatus.ACCEPTED },
      ],
      order: { createdAt: "DESC", id: "ASC" },
      skip: window.skip,
      take: window.take,
    });
  }

  async findPendingRequestsPageForReceiver(receiverUserId: string, window: PageWindow): Promise<[CampusConnection[], number]> {
    return this.manager.getRepository(CampusConnection).findAndCount({
      where: {
        receiverUserId,
        status: ConnectionStatus.PENDING,
      },
      order: { createdAt: "DESC", id: "ASC" },
      skip: window.skip,
      take: window.take,
    });
  }

  async findConnectionById(id: string): Promise<CampusConnection | null> {
    return this.manager.getRepository(CampusConnection).findOne({
      where: { id },
    });
  }

  async updateConnectionStatus(
    id: string,
    status: ConnectionStatus,
  ): Promise<CampusConnection | null> {
    const conn = await this.findConnectionById(id);
    if (!conn) return null;
    conn.status = status;
    return this.manager.getRepository(CampusConnection).save(conn);
  }
}
