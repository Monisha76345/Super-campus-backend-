import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { ConnectDataService } from "./connect-data.service";
import {
  CLUB_FOUNDER_DEFAULT_DEPARTMENT,
  CLUB_FOUNDER_FALLBACK_NAME,
  CLUB_FOUNDER_ROLE,
  CONNECT_MESSAGES,
  CONNECT_NOTIFICATION_SCREEN,
  DEFAULT_CLUBS,
  DEFAULT_MEMBER_BATCH,
  JOINED_MEMBER_DEPARTMENT,
  JOINED_MEMBER_FALLBACK_NAME,
  JOINED_MEMBER_ROLE,
  PLACEMENT_ADMIN_LOOKUP_LIMIT,
  PLACEMENT_ADMIN_ROLES,
  SKILLS_SECTION_HEADING,
  UNKNOWN_ACTOR_NAME,
} from "../constants/connect.constants";
import { CampusClub } from "../entity/campus-club.model";
import { ConnectionAction } from "../entity/enums/connection-action.enum";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { MemberConnectionStatus } from "../entity/enums/member-connection-status.enum";
import { OpportunityType } from "../entity/enums/opportunity-type.enum";
import { CreateEventReqDto } from "../dto/request/create-event.req.dto";
import { CreateClubReqDto } from "../dto/request/create-club.req.dto";
import { CreateOpportunityReqDto } from "../dto/request/create-opportunity.req.dto";
import { CampusEventResDto } from "../dto/response/campus-event.res.dto";
import { CampusClubResDto } from "../dto/response/campus-club.res.dto";
import { CampusOpportunityResDto } from "../dto/response/campus-opportunity.res.dto";
import { ConnectMemberResDto } from "../dto/response/connect-member.res.dto";
import { ConnectionActionResDto } from "../dto/response/connection-action.res.dto";
import { IncomingConnectionResDto } from "../dto/response/incoming-connection.res.dto";
import {
  buildClubAchievements,
  buildInitials,
  buildJoinedMemberInitials,
  isSystemCreator,
  resolveMemberConnectionStatus,
} from "../helpers/connect-format.helper";
import {
  buildCreatorProfileMap,
  buildMemberSearchFilter,
  toPlacementAdminProfile,
} from "../helpers/connect-member.helper";
import { ConnectMapper } from "../mapper/connect.mapper";
import { CampusDirectory } from "src/modules/user/entity/campus-directory.model";
import { CampusConnection } from "../entity/campus-connection.model";
import type {
  ClubMemberItem,
  ConnectionLookup,
  MemberSearchOptions,
} from "../types/connect.types";

@Injectable()
export class ConnectService {
  private readonly logger = new Logger(ConnectService.name);

  constructor(
    private readonly data: ConnectDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
  ) {}

  async getEvents(): Promise<CampusEventResDto[]> {
    try {
      this.logger.debug("Loading campus events");
      const namespace = this.tenantContext.getTenantId();
      const list = await this.data.findEvents(namespace);
      return list.map((event) => ConnectMapper.toEventResponse(event));
    } catch (error) {
      rethrowServiceError(error, this.logger, "ConnectService.getEvents", "Could not load events");
    }
  }

  async createEvent(userId: string, body: CreateEventReqDto): Promise<CampusEventResDto> {
    try {
      this.logger.debug(`User ${userId} is publishing a campus event body=${JSON.stringify(redactSecrets(body))}`);
      const namespace = this.tenantContext.getTenantId();
      const startDate = new Date(body.startsAt);
      const endDate = new Date(body.endsAt);

      if (isNaN(startDate.getTime())) {
        throw new HttpException(CONNECT_MESSAGES.INVALID_EVENT_START, HttpStatus.BAD_REQUEST);
      }
      if (isNaN(endDate.getTime())) {
        throw new HttpException(CONNECT_MESSAGES.INVALID_EVENT_END, HttpStatus.BAD_REQUEST);
      }
      if (endDate <= startDate) {
        throw new HttpException(CONNECT_MESSAGES.EVENT_END_BEFORE_START, HttpStatus.BAD_REQUEST);
      }

      const event = ConnectMapper.toEventEntity(body, userId, startDate, endDate);
      const saved = await this.data.createEvent(namespace, event);
      return ConnectMapper.toEventResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.createEvent userId=${userId}`, "Could not publish the event");
    }
  }

  async getClubs(userId?: string): Promise<CampusClubResDto[]> {
    try {
      this.logger.debug(`User ${userId} is loading campus clubs`);
      const namespace = this.tenantContext.getTenantId();
      const list = await this.loadActiveClubs(namespace);
      return list.map((club) => this.toClubResponse(club, userId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getClubs userId=${userId}`, "Could not load clubs");
    }
  }

  async getClubDetails(clubId: string, userId?: string): Promise<CampusClubResDto> {
    try {
      this.logger.debug(`User ${userId} is loading club ${clubId}`);
      const namespace = this.tenantContext.getTenantId();
      const club = await this.requireClub(namespace, clubId);
      return this.toClubResponse(club, userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getClubDetails clubId=${clubId} userId=${userId}`, "Could not load the club");
    }
  }

  async toggleJoinClub(clubId: string, user: JwtPayload): Promise<CampusClubResDto> {
    try {
      this.logger.debug(`User ${user.sub} is joining or leaving club ${clubId}`);
      const namespace = this.tenantContext.getTenantId();
      const club = await this.requireClub(namespace, clubId);

      const members = Array.isArray(club.membersData) ? [...club.membersData] : [];
      const index = members.findIndex((member) => member.userId === user.sub);

      let isJoined: boolean;
      if (index >= 0) {
        members.splice(index, 1);
        club.memberCount = Math.max(club.memberCount - 1, members.length);
        isJoined = false;
      } else {
        let fullName = user.email ? user.email.split("@")[0] : JOINED_MEMBER_FALLBACK_NAME;
        let usn: string | null = null;
        const directory = await this.findDirectoryBestEffort(namespace, user.sub);
        if (directory?.fullName) {
          fullName = directory.fullName;
          usn = directory.usn || null;
        }

        members.push({
          userId: user.sub,
          fullName,
          clubRole: JOINED_MEMBER_ROLE,
          department: JOINED_MEMBER_DEPARTMENT,
          batch: DEFAULT_MEMBER_BATCH,
          usn,
          initials: buildJoinedMemberInitials(fullName),
          isLead: false,
        });

        club.memberCount = Math.max(club.memberCount + 1, members.length);
        isJoined = true;
      }

      club.membersData = members;
      const saved = await this.data.saveClub(namespace, club);
      const achievements = Array.isArray(saved.achievementsData) ? saved.achievementsData : [];
      return ConnectMapper.toClubResponse(saved, isJoined, members, achievements);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.toggleJoinClub clubId=${clubId} userId=${user.sub}`, "Could not update your club membership");
    }
  }

  async createClub(userId: string, body: CreateClubReqDto): Promise<CampusClubResDto> {
    try {
      this.logger.debug(`User ${userId} is creating a club body=${JSON.stringify(redactSecrets(body))}`);
      const namespace = this.tenantContext.getTenantId();
      let fullName = body.leadName?.trim() || "";
      let usn: string | null = null;
      let department = CLUB_FOUNDER_DEFAULT_DEPARTMENT;
      let batch = DEFAULT_MEMBER_BATCH;

      const directory = await this.findDirectoryBestEffort(namespace, userId);
      if (directory) {
        if (!fullName) fullName = directory.fullName;
        usn = directory.usn || null;
        department = directory.department || department;
        batch = directory.batch || batch;
      }

      if (!fullName) {
        fullName = CLUB_FOUNDER_FALLBACK_NAME;
      }

      const club = ConnectMapper.toClubEntity(body, userId, fullName);
      club.achievementsData = buildClubAchievements(body.achievements, club.id);

      const founderMember: ClubMemberItem = {
        userId,
        fullName,
        clubRole: CLUB_FOUNDER_ROLE,
        department,
        batch,
        usn,
        initials: buildInitials(fullName),
        isLead: true,
      };
      club.membersData = [founderMember];

      const saved = await this.data.saveClub(namespace, club);
      return ConnectMapper.toClubResponse(saved, true, club.membersData, saved.achievementsData || []);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.createClub userId=${userId}`, "Could not create the club");
    }
  }

  async getOpportunities(type?: OpportunityType): Promise<CampusOpportunityResDto[]> {
    try {
      this.logger.debug(`Loading opportunities type=${type}`);
      const namespace = this.tenantContext.getTenantId();
      const list = await this.data.findOpportunities(namespace, type);
      const userIds = Array.from(new Set(list.map((o) => o.createdBy).filter((id) => !isSystemCreator(id))));
      const creatorRecords = await this.data.findCreatorRecords(namespace, userIds);
      const creatorMap = buildCreatorProfileMap(creatorRecords);
      const adminRecord = await this.data.findPlacementAdminRecord(namespace, PLACEMENT_ADMIN_ROLES, PLACEMENT_ADMIN_LOOKUP_LIMIT);
      const defaultAdmin = toPlacementAdminProfile(adminRecord);

      return list.map((o) => ConnectMapper.toListedOpportunityResponse(o, creatorMap.get(o.createdBy), defaultAdmin));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getOpportunities type=${type}`, "Could not load opportunities");
    }
  }

  async createOpportunity(userId: string, body: CreateOpportunityReqDto): Promise<CampusOpportunityResDto> {
    try {
      this.logger.debug(`User ${userId} is publishing an opportunity body=${JSON.stringify(redactSecrets(body))}`);
      const namespace = this.tenantContext.getTenantId();
      let deadlineDate: Date | null = null;
      if (body.deadline && body.deadline.trim()) {
        deadlineDate = new Date(body.deadline.trim());
        if (isNaN(deadlineDate.getTime())) {
          deadlineDate = null;
        }
      }

      let fullDescription = body.description.trim();
      if (body.skillsAndEligibility && body.skillsAndEligibility.trim()) {
        fullDescription += `\n\n${SKILLS_SECTION_HEADING}\n${body.skillsAndEligibility.trim()}`;
      }

      const opportunity = ConnectMapper.toOpportunityEntity(body, userId, fullDescription, deadlineDate);
      const saved = await this.data.createOpportunity(namespace, opportunity);
      const creatorRecords = await this.data.findCreatorRecords(namespace, [userId]);
      const creator = buildCreatorProfileMap(creatorRecords).get(userId);

      return ConnectMapper.toOpportunityResponse(saved, creator);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.createOpportunity userId=${userId}`, "Could not publish the opportunity");
    }
  }

  async getMembers(
    currentUserId?: string,
    options?: MemberSearchOptions,
  ): Promise<ConnectMemberResDto[]> {
    try {
      this.logger.debug(`User ${currentUserId} is searching members options=${JSON.stringify(redactSecrets(options ?? {}))}`);
      const namespace = this.tenantContext.getTenantId();
      const list = await this.data.searchMembers(namespace, buildMemberSearchFilter(options || {}));
      // Exclude the current user so they never see their own profile in discovery
      const filteredList = currentUserId
        ? list.filter((item) => item.user.id !== currentUserId)
        : list;

      const connectionMap = currentUserId
        ? await this.loadConnectionLookup(namespace, currentUserId)
        : new Map<string, ConnectionLookup>();

      return filteredList.map((record) => {
        const connInfo = connectionMap.get(record.user.id);
        const status = connInfo
          ? resolveMemberConnectionStatus(connInfo.status, connInfo.isRequester)
          : MemberConnectionStatus.NONE;
        return ConnectMapper.toMemberResponse(record, status, connInfo?.connectionId ?? null);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getMembers userId=${currentUserId}`, "Could not load members");
    }
  }

  async getMemberById(
    currentUserId: string,
    targetUserId: string,
  ): Promise<ConnectMemberResDto> {
    try {
      this.logger.debug(`User ${currentUserId} is loading member ${targetUserId}`);
      const namespace = this.tenantContext.getTenantId();
      const member = await this.data.findMemberById(namespace, targetUserId);
      if (!member) {
        throw new HttpException(CONNECT_MESSAGES.MEMBER_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      let status = MemberConnectionStatus.NONE;
      let connectionId: string | null = null;
      try {
        const connection = await this.data.findConnection(namespace, currentUserId, targetUserId);
        if (connection) {
          connectionId = connection.id;
          status = resolveMemberConnectionStatus(connection.status, connection.requesterUserId === currentUserId);
        }
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Connection lookup failed between ${currentUserId} and ${targetUserId}; showing NONE: ${reason}`);
        status = MemberConnectionStatus.NONE;
      }

      return ConnectMapper.toMemberResponse(member, status, connectionId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getMemberById targetUserId=${targetUserId} userId=${currentUserId}`, "Could not load the member");
    }
  }

  async connectWithMember(
    requesterId: string,
    receiverId: string,
  ): Promise<ConnectionActionResDto> {
    try {
      this.logger.debug(`User ${requesterId} is sending a connection request to ${receiverId}`);
      const namespace = this.tenantContext.getTenantId();
      if (requesterId === receiverId) {
        throw new HttpException(CONNECT_MESSAGES.CANNOT_CONNECT_SELF, HttpStatus.BAD_REQUEST);
      }

      const target = await this.data.findMemberById(namespace, receiverId);
      if (!target) {
        throw new HttpException(CONNECT_MESSAGES.TARGET_MEMBER_NOT_FOUND, HttpStatus.NOT_FOUND);
      }

      const existing = await this.data.findConnection(namespace, requesterId, receiverId);
      if (existing) {
        return {
          status: existing.status,
          message:
            existing.status === ConnectionStatus.ACCEPTED
              ? CONNECT_MESSAGES.ALREADY_CONNECTED
              : CONNECT_MESSAGES.REQUEST_ALREADY_PENDING,
        };
      }

      const conn = ConnectMapper.toConnectionEntity(requesterId, receiverId);
      await this.data.saveConnection(namespace, conn);

      const requester = await this.data.findMemberById(namespace, requesterId);
      const requesterName = requester?.directory?.fullName || UNKNOWN_ACTOR_NAME;
      void this.notifications.notify({
        userIds: [receiverId],
        category: NotificationCategory.CONNECT,
        type: NotificationType.CONNECTION_REQUEST,
        title: CONNECT_MESSAGES.NEW_REQUEST_TITLE,
        body: `${requesterName} wants to connect with you`,
        actorId: requesterId,
        data: {
          screen: CONNECT_NOTIFICATION_SCREEN,
          connectionId: conn.id,
          requesterUserId: requesterId,
        },
      });

      return {
        status: ConnectionStatus.PENDING,
        message: CONNECT_MESSAGES.REQUEST_SENT,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.connectWithMember requesterId=${requesterId} receiverId=${receiverId}`, "Could not send the connection request");
    }
  }

  async getIncomingRequests(userId: string): Promise<IncomingConnectionResDto[]> {
    try {
      this.logger.debug(`User ${userId} is loading incoming connection requests`);
      const namespace = this.tenantContext.getTenantId();
      const list = await this.data.findIncomingRequests(namespace, userId);
      return list.map((record) => ConnectMapper.toIncomingRequestResponse(record));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getIncomingRequests userId=${userId}`, "Could not load connection requests");
    }
  }

  async respondToConnectionRequest(
    userId: string,
    connectionId: string,
    action: ConnectionAction,
  ): Promise<ConnectionActionResDto> {
    try {
      this.logger.debug(`User ${userId} is responding to connection request ${connectionId} action=${action}`);
      const namespace = this.tenantContext.getTenantId();
      const conn = await this.data.findConnectionById(namespace, connectionId);
      if (!conn) {
        throw new HttpException(CONNECT_MESSAGES.CONNECTION_REQUEST_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      if (conn.receiverUserId !== userId) {
        throw new HttpException(CONNECT_MESSAGES.NOT_CONNECTION_RECIPIENT, HttpStatus.BAD_REQUEST);
      }

      const isAccepted = action === ConnectionAction.ACCEPT;
      const nextStatus = isAccepted ? ConnectionStatus.ACCEPTED : ConnectionStatus.REJECTED;
      await this.data.updateConnectionStatus(namespace, connectionId, nextStatus);

      if (isAccepted) {
        const accepter = await this.data.findMemberById(namespace, userId);
        const accepterName = accepter?.directory?.fullName || UNKNOWN_ACTOR_NAME;
        void this.notifications.notify({
          userIds: [conn.requesterUserId],
          category: NotificationCategory.CONNECT,
          type: NotificationType.CONNECTION_ACCEPTED,
          title: CONNECT_MESSAGES.REQUEST_ACCEPTED_TITLE,
          body: `${accepterName} accepted your connection request`,
          actorId: userId,
          data: {
            screen: CONNECT_NOTIFICATION_SCREEN,
            connectionId: conn.id,
            userId,
          },
        });
      }

      return {
        status: nextStatus,
        message: isAccepted ? CONNECT_MESSAGES.REQUEST_ACCEPTED : CONNECT_MESSAGES.REQUEST_DECLINED,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.respondToConnectionRequest connectionId=${connectionId} userId=${userId}`, "Could not respond to the connection request");
    }
  }

  async getMyConnections(userId: string): Promise<ConnectMemberResDto[]> {
    try {
      this.logger.debug(`User ${userId} is loading their connection network`);
      const namespace = this.tenantContext.getTenantId();
      const list = await this.data.findAcceptedConnections(namespace, userId);
      return list.map((record) => ConnectMapper.toMemberResponse(record, MemberConnectionStatus.ACCEPTED));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getMyConnections userId=${userId}`, "Could not load your connections");
    }
  }

  async listAcceptedPeerUserIds(userId: string): Promise<string[]> {
    try {
      this.logger.debug(`Loading accepted connection peers of user ${userId}`);
      const namespace = this.tenantContext.getTenantId();
      const connections = await this.data.findAcceptedConnectionsForUser(namespace, userId);
      return connections.map((conn) => (conn.requesterUserId === userId ? conn.receiverUserId : conn.requesterUserId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.listAcceptedPeerUserIds userId=${userId}`, "Could not load your connections");
    }
  }

  async listClubLeadUserIds(): Promise<string[]> {
    try {
      this.logger.debug("Loading club lead user ids");
      const namespace = this.tenantContext.getTenantId();
      const clubs = await this.data.findClubLeaders(namespace);
      return clubs.map((club) => club.leadUserId).filter(Boolean) as string[];
    } catch (error) {
      rethrowServiceError(error, this.logger, "ConnectService.listClubLeadUserIds", "Could not load club leads");
    }
  }

  private toClubResponse(club: CampusClub, userId?: string): CampusClubResDto {
    const members = Array.isArray(club.membersData) ? club.membersData : [];
    const isJoined = Boolean(userId && members.some((member) => member.userId === userId));
    const achievements = Array.isArray(club.achievementsData) ? club.achievementsData : [];
    return ConnectMapper.toClubResponse(club, isJoined, members, achievements);
  }

  private async loadActiveClubs(namespace: string): Promise<CampusClub[]> {
    try {
      this.logger.debug(`Loading active clubs in namespace ${namespace}`);
      const clubs = await this.data.findActiveClubs(namespace);
      if (clubs.length > 0) return clubs;
      this.logger.log(`No active clubs in namespace ${namespace}; seeding the default clubs`);
      return await this.data.saveClubs(namespace, ConnectMapper.toClubSeedEntities(DEFAULT_CLUBS));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.loadActiveClubs namespace=${namespace}`, "Could not load clubs");
    }
  }

  private async requireClub(namespace: string, clubId: string): Promise<CampusClub> {
    try {
      this.logger.debug(`Loading club ${clubId} in namespace ${namespace}`);
      const club = await this.data.findClubById(namespace, clubId);
      if (!club) {
        throw new HttpException(CONNECT_MESSAGES.CLUB_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      return club;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.requireClub clubId=${clubId} namespace=${namespace}`, "Could not load the club");
    }
  }

  /**
   * Directory details are best-effort: a failed lookup returns null so joining or creating
   * a club still works with fallback member details.
   */
  private async findDirectoryBestEffort(namespace: string, userId: string): Promise<CampusDirectory | null> {
    try {
      this.logger.debug(`Loading directory details of user ${userId} in namespace ${namespace}`);
      try {
        const member = await this.data.findMemberById(namespace, userId);
        return member?.directory ?? null;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Directory lookup failed for user ${userId}; using fallback member details: ${reason}`);
        return null;
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.findDirectoryBestEffort userId=${userId} namespace=${namespace}`, "Could not load your directory details");
    }
  }

  private async loadConnectionLookup(namespace: string, userId: string): Promise<Map<string, ConnectionLookup>> {
    try {
      this.logger.debug(`Loading connection lookup of user ${userId} in namespace ${namespace}`);
      const connectionMap = new Map<string, ConnectionLookup>();
      let connections: CampusConnection[] = [];
      try {
        connections = await this.data.findConnectionsForUser(namespace, userId);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Connection lookup failed for user ${userId}; showing members without connection status: ${reason}`);
      }
      connections.forEach((c) => {
        const isRequester = c.requesterUserId === userId;
        const otherId = isRequester ? c.receiverUserId : c.requesterUserId;
        connectionMap.set(otherId, {
          status: c.status,
          connectionId: c.id,
          isRequester,
        });
      });
      return connectionMap;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.loadConnectionLookup userId=${userId} namespace=${namespace}`, "Could not load members");
    }
  }
}
