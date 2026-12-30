import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow, PaginatedResult } from "src/core/common/types/pagination.types";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { ModerationTargetType } from "src/modules/moderation/entity/enums/moderation-target-type.enum";
import { ModerationPolicyService } from "src/modules/moderation/service/moderation-policy.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { UserDirectoryService } from "src/modules/user/service/user-directory.service";
import type { DirectoryPersonSummary } from "src/modules/user/types/user-directory.types";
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
import { ClubStatus } from "../entity/enums/club-status.enum";
import { ConnectionAction } from "../entity/enums/connection-action.enum";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { MemberConnectionStatus } from "../entity/enums/member-connection-status.enum";
import { CreateEventReqDto } from "../dto/request/create-event.req.dto";
import { CreateClubReqDto } from "../dto/request/create-club.req.dto";
import { CreateOpportunityReqDto } from "../dto/request/create-opportunity.req.dto";
import { MemberListQueryDto } from "../dto/request/member-list-query.req.dto";
import { OpportunityListQueryDto } from "../dto/request/opportunity-list-query.req.dto";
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
  attachConnectionMembers,
  buildCreatorProfileMap,
  buildMemberSearchFilter,
  toMemberRecord,
  toMemberRecords,
  toPlacementAdminProfile,
} from "../helpers/connect-member.helper";
import { ConnectMapper } from "../mapper/connect.mapper";
import { CampusConnection } from "../entity/campus-connection.model";
import type {
  ClubMemberItem,
  ConnectFeedExclusionFilter,
  ConnectModerationTarget,
  ConnectionLookup,
  ConnectionMemberRecord,
  MemberRecord,
} from "../types/connect.types";

@Injectable()
export class ConnectService {
  private readonly logger = new Logger(ConnectService.name);

  constructor(
    private readonly data: ConnectDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
    private readonly userDirectory: UserDirectoryService,
    @Inject(forwardRef(() => ModerationPolicyService)) private readonly moderation: ModerationPolicyService,
  ) {}

  async getEvents(query: PaginationQueryDto, userId?: string): Promise<PaginatedResult<CampusEventResDto>> {
    try {
      this.logger.debug(`Loading campus events query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const exclusions = userId
        ? await this.loadFeedExclusions(namespace, userId, ModerationTargetType.EVENT)
        : undefined;
      const [events, total] = await this.data.findEventsPage(namespace, toPageWindow(query), exclusions);
      return paginated(events.map((event) => ConnectMapper.toEventResponse(event)), {
        page: query.page,
        limit: query.limit,
        total,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, "ConnectService.getEvents", "Could not load events");
    }
  }

  async createEvent(userId: string, body: CreateEventReqDto): Promise<CampusEventResDto> {
    try {
      this.logger.debug(`User ${userId} is publishing a campus event body=${JSON.stringify(redactSecrets(body))}`);
      await this.moderation.assertContentClean([body.title, body.description, body.venue]);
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

  async getClubs(query: PaginationQueryDto, userId?: string): Promise<PaginatedResult<CampusClubResDto>> {
    try {
      this.logger.debug(`User ${userId} is loading campus clubs query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const exclusions = userId
        ? await this.loadFeedExclusions(namespace, userId, ModerationTargetType.CLUB)
        : undefined;
      const [clubs, total] = await this.loadActiveClubsPage(namespace, toPageWindow(query), exclusions);
      return paginated(clubs.map((club) => this.toClubResponse(club, userId)), {
        page: query.page,
        limit: query.limit,
        total,
      });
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
      await this.moderation.assertContentClean([body.name, body.description, body.overview]);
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

  async getOpportunities(query: OpportunityListQueryDto, userId?: string): Promise<PaginatedResult<CampusOpportunityResDto>> {
    try {
      this.logger.debug(`Loading opportunities query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const exclusions = userId
        ? await this.loadFeedExclusions(namespace, userId, ModerationTargetType.OPPORTUNITY)
        : undefined;
      const [list, total] = await this.data.findOpportunitiesPage(namespace, query.type, toPageWindow(query), exclusions);
      const userIds = Array.from(new Set(list.map((o) => o.createdBy).filter((id) => !isSystemCreator(id))));
      const creatorProfiles = await this.userDirectory.findUserDirectoryProfiles(namespace, userIds);
      const creatorMap = buildCreatorProfileMap(toMemberRecords(creatorProfiles));
      const adminProfile = await this.userDirectory.findFirstMemberWithRoles(namespace, PLACEMENT_ADMIN_ROLES, PLACEMENT_ADMIN_LOOKUP_LIMIT);
      const defaultAdmin = toPlacementAdminProfile(adminProfile);

      const items = list.map((o) => ConnectMapper.toListedOpportunityResponse(o, creatorMap.get(o.createdBy), defaultAdmin));
      return paginated(items, { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getOpportunities type=${query.type}`, "Could not load opportunities");
    }
  }

  async createOpportunity(userId: string, body: CreateOpportunityReqDto): Promise<CampusOpportunityResDto> {
    try {
      this.logger.debug(`User ${userId} is publishing an opportunity body=${JSON.stringify(redactSecrets(body))}`);
      await this.moderation.assertContentClean([
        body.title,
        body.company,
        body.description,
        body.skillsAndEligibility,
      ]);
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
      const creatorProfiles = await this.userDirectory.findUserDirectoryProfiles(namespace, [userId]);
      const creator = buildCreatorProfileMap(toMemberRecords(creatorProfiles)).get(userId);

      return ConnectMapper.toOpportunityResponse(saved, creator);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.createOpportunity userId=${userId}`, "Could not publish the opportunity");
    }
  }

  async getMembers(
    query: MemberListQueryDto,
    currentUserId?: string,
  ): Promise<PaginatedResult<ConnectMemberResDto>> {
    try {
      this.logger.debug(`User ${currentUserId} is searching members query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const excludedUserIds = currentUserId
        ? await this.moderation.getExcludedUserIds(namespace, currentUserId)
        : [];
      const window = toPageWindow(query);
      // Exclude the current user and blocked users so they never appear in discovery
      const page = await this.userDirectory.searchDirectoryMembersPage(namespace, {
        ...buildMemberSearchFilter({ role: query.role, batch: query.batch, query: query.q }),
        excludeUserId: currentUserId,
        excludeUserIds: excludedUserIds,
        skip: window.skip,
        take: window.take,
      });
      const records = toMemberRecords(page.profiles);

      const connectionMap = currentUserId
        ? await this.loadConnectionLookup(namespace, currentUserId)
        : new Map<string, ConnectionLookup>();

      const items = records.map((record) => {
        const connInfo = connectionMap.get(record.userId);
        const status = connInfo
          ? resolveMemberConnectionStatus(connInfo.status, connInfo.isRequester)
          : MemberConnectionStatus.NONE;
        return ConnectMapper.toMemberResponse(record, status, connInfo?.connectionId ?? null);
      });
      return paginated(items, { page: query.page, limit: query.limit, total: page.total });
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
      await this.moderation.assertNotBlocked(namespace, currentUserId, targetUserId);
      const member = await this.findMember(namespace, targetUserId);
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
      await this.moderation.assertNotBlocked(namespace, requesterId, receiverId);

      const target = await this.findMember(namespace, receiverId);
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

      const requester = await this.findMember(namespace, requesterId);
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

  async getIncomingRequests(userId: string, query: PaginationQueryDto): Promise<PaginatedResult<IncomingConnectionResDto>> {
    try {
      this.logger.debug(`User ${userId} is loading incoming connection requests query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [requests, total] = await this.data.findPendingRequestsPageForReceiver(namespace, userId, toPageWindow(query));
      const list = await this.attachMembers(
        namespace,
        requests,
        requests.map((request) => request.requesterUserId),
      );
      return paginated(list.map((record) => ConnectMapper.toIncomingRequestResponse(record)), {
        page: query.page,
        limit: query.limit,
        total,
      });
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
        const accepter = await this.findMember(namespace, userId);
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

  async getMyConnections(userId: string, query: PaginationQueryDto): Promise<PaginatedResult<ConnectMemberResDto>> {
    try {
      this.logger.debug(`User ${userId} is loading their connection network query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [connections, total] = await this.data.findAcceptedConnectionsPageForUser(namespace, userId, toPageWindow(query));
      const list = await this.attachMembers(
        namespace,
        connections,
        connections.map((conn) => (conn.requesterUserId === userId ? conn.receiverUserId : conn.requesterUserId)),
      );
      return paginated(list.map((record) => ConnectMapper.toMemberResponse(record, MemberConnectionStatus.ACCEPTED)), {
        page: query.page,
        limit: query.limit,
        total,
      });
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

  private async loadActiveClubsPage(
    namespace: string,
    window: PageWindow,
    exclusions?: ConnectFeedExclusionFilter,
  ): Promise<[CampusClub[], number]> {
    try {
      this.logger.debug(`Loading active clubs in namespace ${namespace} (skip=${window.skip}, take=${window.take})`);
      const [clubs, total] = await this.data.findActiveClubsPage(namespace, window, exclusions);
      if (total > 0 || exclusions?.excludedCreatorIds?.length || exclusions?.excludedTargetIds?.length) {
        return [clubs, total];
      }
      this.logger.log(`No active clubs in namespace ${namespace}; seeding the default clubs`);
      await this.data.saveClubs(namespace, ConnectMapper.toClubSeedEntities(DEFAULT_CLUBS));
      return await this.data.findActiveClubsPage(namespace, window, exclusions);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.loadActiveClubsPage namespace=${namespace}`, "Could not load clubs");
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
  private async findDirectoryBestEffort(namespace: string, userId: string): Promise<DirectoryPersonSummary | null> {
    try {
      this.logger.debug(`Loading directory details of user ${userId} in namespace ${namespace}`);
      try {
        const member = await this.findMember(namespace, userId);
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

  /** Null when the user is unknown or has no directory row. */
  private async findMember(namespace: string, userId: string): Promise<MemberRecord | null> {
    try {
      this.logger.debug(`Loading member ${userId} in namespace ${namespace}`);
      const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, [userId]);
      return toMemberRecord(profiles.find((profile) => profile.userId === userId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.findMember userId=${userId} namespace=${namespace}`, "Could not load the member");
    }
  }

  /** `memberUserIds[i]` is the user shown for `connections[i]`. */
  private async attachMembers(
    namespace: string,
    connections: CampusConnection[],
    memberUserIds: string[],
  ): Promise<ConnectionMemberRecord[]> {
    try {
      this.logger.debug(`Loading members of ${connections.length} connection(s) in namespace ${namespace}`);
      if (!connections.length) return [];
      const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, memberUserIds);
      return attachConnectionMembers(connections, memberUserIds, profiles);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.attachMembers namespace=${namespace}`, "Could not load your connections");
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

  private async loadFeedExclusions(
    namespace: string,
    userId: string,
    targetType: ModerationTargetType,
  ): Promise<ConnectFeedExclusionFilter> {
    try {
      this.logger.debug(`Loading moderation exclusions for user ${userId} targetType=${targetType}`);
      const excludedCreatorIds = await this.moderation.getExcludedUserIds(namespace, userId);
      const excludedTargetIds = await this.moderation.getReportedTargetIds(namespace, userId, targetType);
      return { excludedCreatorIds, excludedTargetIds };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.loadFeedExclusions userId=${userId}`, "Could not load feed filters");
    }
  }

  async getClubForModeration(namespace: string, clubId: string): Promise<ConnectModerationTarget> {
    try {
      this.logger.debug(`Loading club ${clubId} for moderation in namespace ${namespace}`);
      const club = await this.data.findClubById(namespace, clubId);
      if (!club || club.status === ClubStatus.INACTIVE) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      const authorId = club.leadUserId || (isSystemCreator(club.createdBy) ? null : club.createdBy);
      return {
        exists: true,
        targetAuthorId: authorId,
        parentTargetId: null,
        contentSnapshot: `${club.name}: ${club.description}`,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getClubForModeration clubId=${clubId}`, "Could not inspect the club");
    }
  }

  async getEventForModeration(namespace: string, eventId: string): Promise<ConnectModerationTarget> {
    try {
      this.logger.debug(`Loading event ${eventId} for moderation in namespace ${namespace}`);
      const event = await this.data.findEventById(namespace, eventId);
      if (!event) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: isSystemCreator(event.createdBy) ? null : event.createdBy,
        parentTargetId: null,
        contentSnapshot: `${event.title}: ${event.description}`,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getEventForModeration eventId=${eventId}`, "Could not inspect the event");
    }
  }

  async getOpportunityForModeration(namespace: string, opportunityId: string): Promise<ConnectModerationTarget> {
    try {
      this.logger.debug(`Loading opportunity ${opportunityId} for moderation in namespace ${namespace}`);
      const opp = await this.data.findOpportunityById(namespace, opportunityId);
      if (!opp) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: isSystemCreator(opp.createdBy) ? null : opp.createdBy,
        parentTargetId: null,
        contentSnapshot: `${opp.title} (${opp.company}): ${opp.description}`,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.getOpportunityForModeration opportunityId=${opportunityId}`, "Could not inspect the opportunity");
    }
  }

  async deleteClub(clubId: string, actorId: string): Promise<{ deleted: boolean }> {
    try {
      const namespace = this.tenantContext.getTenantId();
      this.logger.debug(`Admin ${actorId} deleting club ${clubId} in namespace ${namespace}`);
      const club = await this.data.findClubById(namespace, clubId);
      if (!club) {
        throw new HttpException(CONNECT_MESSAGES.CLUB_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      club.status = ClubStatus.INACTIVE;
      await this.data.saveClub(namespace, club);
      return { deleted: true };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.deleteClub clubId=${clubId} actorId=${actorId}`, "Could not delete the club");
    }
  }

  async removeClubForModeration(namespace: string, clubId: string): Promise<boolean> {
    try {
      this.logger.debug(`Moderator deactivating club ${clubId} in namespace ${namespace}`);
      const club = await this.data.findClubById(namespace, clubId);
      if (!club) return false;
      club.status = ClubStatus.INACTIVE;
      await this.data.saveClub(namespace, club);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.removeClubForModeration clubId=${clubId}`, "Could not remove the club");
    }
  }

  async removeEventForModeration(namespace: string, eventId: string): Promise<boolean> {
    try {
      this.logger.debug(`Moderator deleting event ${eventId} in namespace ${namespace}`);
      const event = await this.data.findEventById(namespace, eventId);
      if (!event) return false;
      await this.data.deleteEvent(namespace, eventId);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.removeEventForModeration eventId=${eventId}`, "Could not remove the event");
    }
  }

  async removeOpportunityForModeration(namespace: string, opportunityId: string): Promise<boolean> {
    try {
      this.logger.debug(`Moderator deleting opportunity ${opportunityId} in namespace ${namespace}`);
      const opp = await this.data.findOpportunityById(namespace, opportunityId);
      if (!opp) return false;
      await this.data.deleteOpportunity(namespace, opportunityId);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ConnectService.removeOpportunityForModeration opportunityId=${opportunityId}`, "Could not remove the opportunity");
    }
  }
}
