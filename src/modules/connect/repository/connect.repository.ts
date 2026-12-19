import { EntityManager, FindOptionsWhere, In } from "typeorm";
import { CampusDirectory } from "src/modules/user/entity/campus-directory.model";
import { AccountStatus } from "src/modules/user/entity/enums/account-status.enum";
import { DirectoryRole } from "src/modules/user/entity/enums/directory-role.enum";
import { UserAccount } from "src/modules/user/entity/user.model";
import { UserProfile } from "src/modules/user/entity/profile.model";
import { MEMBER_SEARCH_LIMIT } from "../constants/connect.constants";
import { CampusEvent } from "../entity/campus-event.model";
import { CampusClub } from "../entity/campus-club.model";
import { CampusOpportunity } from "../entity/campus-opportunity.model";
import { CampusConnection } from "../entity/campus-connection.model";
import { ClubStatus } from "../entity/enums/club-status.enum";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { EventStatus } from "../entity/enums/event-status.enum";
import { OpportunityType } from "../entity/enums/opportunity-type.enum";
import type { ConnectionMemberRecord, MemberRecord, MemberSearchFilter } from "../types/connect.types";

export class ConnectRepository {
  constructor(private readonly manager: EntityManager) {}

  async findEvents(status?: EventStatus): Promise<CampusEvent[]> {
    const qb = this.manager.getRepository(CampusEvent).createQueryBuilder("e");
    if (status) {
      qb.where("e.status = :status", { status });
    }
    qb.orderBy("e.starts_at", "ASC");
    return qb.getMany();
  }

  async createEvent(event: CampusEvent): Promise<CampusEvent> {
    return this.manager.getRepository(CampusEvent).save(event);
  }

  async findEventById(id: string): Promise<CampusEvent | null> {
    return this.manager.getRepository(CampusEvent).findOne({ where: { id } });
  }

  async findActiveClubs(): Promise<CampusClub[]> {
    return this.manager.getRepository(CampusClub).find({
      where: { status: ClubStatus.ACTIVE },
      order: { memberCount: "DESC" },
    });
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

  async findOpportunities(type?: OpportunityType): Promise<CampusOpportunity[]> {
    const where: FindOptionsWhere<CampusOpportunity> = {};
    if (type) {
      where.type = type;
    }
    return this.manager.getRepository(CampusOpportunity).find({
      where,
      order: { createdAt: "DESC" },
    });
  }

  async createOpportunity(opportunity: CampusOpportunity): Promise<CampusOpportunity> {
    return this.manager.getRepository(CampusOpportunity).save(opportunity);
  }

  async findCreatorRecords(userIds: string[]): Promise<MemberRecord[]> {
    if (!userIds.length) return [];

    const users = await this.manager.getRepository(UserAccount).find({
      where: { id: In(userIds) },
    });
    if (!users.length) return [];

    const dirIds = users.map((u) => u.directoryId).filter(Boolean);
    const directories = dirIds.length
      ? await this.manager.getRepository(CampusDirectory).find({ where: { id: In(dirIds) } })
      : [];
    const profiles = await this.manager.getRepository(UserProfile).find({
      where: { userId: In(userIds) },
      select: ["id", "userId", "photoKey"],
    });

    const dirMap = new Map(directories.map((d) => [d.id, d]));
    const profileMap = new Map(profiles.map((p) => [p.userId, p]));

    const results: MemberRecord[] = [];
    for (const u of users) {
      const directory = dirMap.get(u.directoryId);
      if (directory) {
        results.push({ user: u, directory, profile: profileMap.get(u.id) || null });
      }
    }
    return results;
  }

  async findPlacementAdminRecord(roles: DirectoryRole[], lookupLimit: number): Promise<MemberRecord | null> {
    const adminDirs = await this.manager.getRepository(CampusDirectory).find({
      where: { role: In(roles) },
      take: lookupLimit,
    });
    if (!adminDirs.length) return null;

    const adminDirIds = adminDirs.map((d) => d.id);
    const user = await this.manager.getRepository(UserAccount).findOne({
      where: { directoryId: In(adminDirIds) },
    });
    if (!user) return null;

    const directory = adminDirs.find((d) => d.id === user.directoryId) || adminDirs[0];
    const profile = await this.manager.getRepository(UserProfile).findOne({
      where: { userId: user.id },
      select: ["id", "userId", "photoKey"],
    });

    return { user, directory, profile };
  }

  async searchMembers(filter: MemberSearchFilter): Promise<MemberRecord[]> {
    const dirQb = this.manager.getRepository(CampusDirectory).createQueryBuilder("d");

    if (filter.role) {
      dirQb.andWhere("d.role = :role", { role: filter.role });
    }

    if (filter.batch) {
      dirQb.andWhere("d.batch = :batch", { batch: filter.batch });
    }

    if (filter.searchPattern) {
      dirQb.andWhere("(LOWER(d.fullName) LIKE :q OR LOWER(d.usn) LIKE :q OR LOWER(d.collegeEmail) LIKE :q)", { q: filter.searchPattern });
    }

    dirQb.orderBy("d.fullName", "ASC").take(MEMBER_SEARCH_LIMIT);
    const directories = await dirQb.getMany();
    if (!directories.length) return [];

    const dirIds = directories.map((d) => d.id);
    const users = await this.manager.getRepository(UserAccount).find({
      where: {
        directoryId: In(dirIds),
        status: AccountStatus.ACTIVE,
      },
    });

    const userIds = users.map((u) => u.id);
    const profiles = userIds.length
      ? await this.manager.getRepository(UserProfile).find({
          where: { userId: In(userIds) },
          select: ["id", "userId", "photoKey"],
        })
      : [];

    const profileMap = new Map(profiles.map((p) => [p.userId, p]));
    const userMap = new Map(users.map((u) => [u.directoryId, u]));

    const results: MemberRecord[] = [];
    directories.forEach((d) => {
      const u = userMap.get(d.id);
      if (u) {
        results.push({
          user: u,
          directory: d,
          profile: profileMap.get(u.id) || null,
        });
      }
    });

    return results;
  }

  async findMemberById(userId: string): Promise<MemberRecord | null> {
    const user = await this.manager.getRepository(UserAccount).findOne({
      where: { id: userId },
    });
    if (!user || !user.directoryId) return null;

    const directory = await this.manager.getRepository(CampusDirectory).findOne({
      where: { id: user.directoryId },
    });
    if (!directory) return null;

    const profile = await this.manager.getRepository(UserProfile).findOne({
      where: { userId },
    });

    return { user, directory, profile };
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

  async findIncomingRequests(receiverUserId: string): Promise<ConnectionMemberRecord[]> {
    const requests = await this.manager.getRepository(CampusConnection).find({
      where: {
        receiverUserId,
        status: ConnectionStatus.PENDING,
      },
      order: { createdAt: "DESC" },
    });
    if (!requests.length) return [];

    return this.attachMembers(requests, requests.map((r) => r.requesterUserId));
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

  async findAcceptedConnections(userId: string): Promise<ConnectionMemberRecord[]> {
    const connections = await this.findAcceptedConnectionsForUser(userId);
    if (!connections.length) return [];

    const otherUserIds = connections.map((c) =>
      c.requesterUserId === userId ? c.receiverUserId : c.requesterUserId,
    );
    return this.attachMembers(connections, otherUserIds);
  }

  /** `memberUserIds[i]` is the user shown for `connections[i]`. */
  private async attachMembers(
    connections: CampusConnection[],
    memberUserIds: string[],
  ): Promise<ConnectionMemberRecord[]> {
    const users = await this.manager.getRepository(UserAccount).find({
      where: { id: In(memberUserIds) },
    });
    const dirIds = users.map((u) => u.directoryId).filter(Boolean) as string[];
    const directories = dirIds.length
      ? await this.manager.getRepository(CampusDirectory).find({
          where: { id: In(dirIds) },
        })
      : [];
    const profiles = await this.manager.getRepository(UserProfile).find({
      where: { userId: In(memberUserIds) },
    });

    const userMap = new Map(users.map((u) => [u.id, u]));
    const dirMap = new Map(directories.map((d) => [d.id, d]));
    const profileMap = new Map(profiles.map((p) => [p.userId, p]));

    const results: ConnectionMemberRecord[] = [];
    connections.forEach((connection, index) => {
      const u = userMap.get(memberUserIds[index]);
      if (u) {
        const d = dirMap.get(u.directoryId);
        if (d) {
          results.push({
            connection,
            user: u,
            directory: d,
            profile: profileMap.get(u.id) || null,
          });
        }
      }
    });

    return results;
  }
}
