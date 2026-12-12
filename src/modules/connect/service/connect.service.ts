import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { ConnectDataService } from "./connect-data.service";
import { CampusEvent } from "../entity/campus-event.model";
import { CampusClub } from "../entity/campus-club.model";
import { CampusOpportunity } from "../entity/campus-opportunity.model";
import { CampusConnection, ConnectionStatus } from "../entity/campus-connection.model";
import { EventStatus } from "../entity/enums/event-status.enum";
import { OpportunityType } from "../entity/enums/opportunity-type.enum";
import { CreateEventReqDto } from "../dto/request/create-event.req.dto";
import { CreateClubReqDto } from "../dto/request/create-club.req.dto";
import { CreateOpportunityReqDto } from "../dto/request/create-opportunity.req.dto";
import { CampusEventResDto } from "../dto/response/campus-event.res.dto";
import { CampusClubResDto } from "../dto/response/campus-club.res.dto";
import { CampusOpportunityResDto } from "../dto/response/campus-opportunity.res.dto";
import { ConnectMemberResDto } from "../dto/response/connect-member.res.dto";
import { IncomingConnectionResDto } from "../dto/response/incoming-connection.res.dto";

@Injectable()
export class ConnectService {
  private readonly logger = new Logger(ConnectService.name);

  constructor(
    private readonly data: ConnectDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
  ) {}

  private get namespace(): string {
    return this.tenantContext.getTenantId();
  }

  private initials(name: string): string {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "U";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  private formatDate(date: Date): string {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const d = new Date(date);
    return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  private formatTime(date: Date): string {
    const d = new Date(date);
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  }

  async getEvents(): Promise<CampusEventResDto[]> {
    try {
      this.logger.debug("getEvents");
      const list = await this.data.findEvents(this.namespace);
      return list.map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description,
      venue: e.venue,
      startsAt: new Date(e.startsAt).toISOString(),
      endsAt: new Date(e.endsAt).toISOString(),
      capacity: e.capacity,
      registeredCount: e.registeredCount,
      bannerKey: e.bannerKey,
      status: e.status,
      formattedDate: this.formatDate(e.startsAt),
      formattedTime: `${this.formatTime(e.startsAt)} - ${this.formatTime(e.endsAt)}`,
      createdBy: e.createdBy,
    }));
    } catch (error) {
      rethrowServiceError(error, this.logger, "ConnectService.getEvents", "Could not load events");
    }
  }

  async createEvent(userId: string, body: CreateEventReqDto): Promise<CampusEventResDto> {
    try {
      this.logger.debug(`createEvent userId=${userId}`);
      const startDate = new Date(body.startsAt);
    const endDate = new Date(body.endsAt);

    if (isNaN(startDate.getTime())) {
      throw new HttpException("Invalid event start date/time", HttpStatus.BAD_REQUEST);
    }
    if (isNaN(endDate.getTime())) {
      throw new HttpException("Invalid event end date/time", HttpStatus.BAD_REQUEST);
    }
    if (endDate <= startDate) {
      throw new HttpException("Event end time must be after start time", HttpStatus.BAD_REQUEST);
    }

    const event = new CampusEvent();
    event.id = randomUUID();
    event.title = body.title.trim();
    event.description = body.description.trim();
    event.venue = body.venue.trim();
    event.startsAt = startDate;
    event.endsAt = endDate;
    event.capacity = body.capacity ?? null;
    event.registeredCount = 0;
    event.bannerKey = null;
    event.status = EventStatus.UPCOMING;
    event.createdBy = userId;

    const saved = await this.data.createEvent(this.namespace, event);

    return {
      id: saved.id,
      title: saved.title,
      description: saved.description,
      venue: saved.venue,
      startsAt: new Date(saved.startsAt).toISOString(),
      endsAt: new Date(saved.endsAt).toISOString(),
      capacity: saved.capacity,
      registeredCount: saved.registeredCount,
      bannerKey: saved.bannerKey,
      status: saved.status,
      formattedDate: this.formatDate(saved.startsAt),
      formattedTime: `${this.formatTime(saved.startsAt)} - ${this.formatTime(saved.endsAt)}`,
      createdBy: saved.createdBy,
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.createEvent userId=${userId}`,
        "Could not create the event",
      );
    }
  }

  async getClubs(userId?: string): Promise<CampusClubResDto[]> {
    try {
      this.logger.debug("getClubs");
      const list = await this.data.findClubs(this.namespace);
    return list.map((c) => {
      const members = Array.isArray(c.membersData) ? c.membersData : [];
      const isJoined = Boolean(userId && members.some((m: any) => m.userId === userId));
      const achievements = Array.isArray(c.achievementsData) ? c.achievementsData : [];
      return {
        id: c.id,
        name: c.name,
        category: c.category,
        description: c.description,
        overview: c.overview || null,
        leadUserId: c.leadUserId,
        leadName: c.leadName,
        meetingSchedule: c.meetingSchedule,
        roomOrVenue: c.roomOrVenue,
        contactEmail: c.contactEmail,
        memberCount: c.memberCount,
        bannerKey: c.bannerKey,
        status: c.status,
        isJoined,
        members,
        achievements,
      };
    });
    } catch (error) {
      rethrowServiceError(error, this.logger, "ConnectService.getClubs", "Could not load clubs");
    }
  }

  async getClubDetails(clubId: string, userId?: string): Promise<CampusClubResDto> {
    try {
      this.logger.debug(`getClubDetails clubId=${clubId}`);
      const club = await this.data.findClubById(this.namespace, clubId);
    if (!club) {
      throw new HttpException("Club not found", HttpStatus.NOT_FOUND);
    }

    const members = Array.isArray(club.membersData) ? club.membersData : [];
    const isJoined = Boolean(userId && members.some((m: any) => m.userId === userId));
    const achievements = Array.isArray(club.achievementsData) ? club.achievementsData : [];

    return {
      id: club.id,
      name: club.name,
      category: club.category,
      description: club.description,
      overview: club.overview || null,
      leadUserId: club.leadUserId,
      leadName: club.leadName,
      meetingSchedule: club.meetingSchedule,
      roomOrVenue: club.roomOrVenue,
      contactEmail: club.contactEmail,
      memberCount: club.memberCount,
      bannerKey: club.bannerKey,
      status: club.status,
      isJoined,
      members,
      achievements,
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.getClubDetails clubId=${clubId}`,
        "Could not load club details",
      );
    }
  }

  async toggleJoinClub(clubId: string, user: JwtPayload): Promise<CampusClubResDto> {
    try {
      this.logger.debug(`toggleJoinClub clubId=${clubId} userId=${user.sub}`);
      const club = await this.data.findClubById(this.namespace, clubId);
    if (!club) {
      throw new HttpException("Club not found", HttpStatus.NOT_FOUND);
    }

    let members = Array.isArray(club.membersData) ? [...club.membersData] : [];
    const index = members.findIndex((m: any) => m.userId === user.sub);

    let isJoined: boolean;
    if (index >= 0) {
      // Leave club
      members.splice(index, 1);
      club.memberCount = Math.max(club.memberCount - 1, members.length);
      isJoined = false;
    } else {
      // Join club
      const userEmailPrefix = user.email ? user.email.split("@")[0] : "Student";
      let fullName = userEmailPrefix;
      let usn = null;

      try {
        const dirInfo = await this.data.findMemberById(this.namespace, user.sub);
        if (dirInfo?.directory?.fullName) {
          fullName = dirInfo.directory.fullName;
          usn = dirInfo.directory.usn || null;
        }
      } catch {
        // Fallback to email name
      }

      const initials = fullName
        .split(" ")
        .map((p: string) => p.charAt(0))
        .join("")
        .slice(0, 2)
        .toUpperCase();

      members.push({
        userId: user.sub,
        fullName,
        clubRole: "Active Member",
        department: "Engineering",
        batch: "2024",
        usn,
        initials,
        isLead: false,
      });

      club.memberCount = Math.max(club.memberCount + 1, members.length);
      isJoined = true;
    }

    club.membersData = members;
    const saved = await this.data.saveClub(this.namespace, club);
    const achievements = Array.isArray(saved.achievementsData) ? saved.achievementsData : [];

    return {
      id: saved.id,
      name: saved.name,
      category: saved.category,
      description: saved.description,
      overview: saved.overview || null,
      leadUserId: saved.leadUserId,
      leadName: saved.leadName,
      meetingSchedule: saved.meetingSchedule,
      roomOrVenue: saved.roomOrVenue,
      contactEmail: saved.contactEmail,
      memberCount: saved.memberCount,
      bannerKey: saved.bannerKey,
      status: saved.status,
      isJoined,
      members,
      achievements,
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.toggleJoinClub clubId=${clubId} userId=${user.sub}`,
        "Could not update club membership",
      );
    }
  }

  async createClub(userId: string, body: CreateClubReqDto): Promise<CampusClubResDto> {
    try {
      this.logger.debug(`createClub userId=${userId}`);
      let fullName = body.leadName?.trim() || "";
    let usn: string | null = null;
    let department = "Campus";
    let batch = "2024";

    try {
      const dirInfo = await this.data.findMemberById(this.namespace, userId);
      if (dirInfo?.directory) {
        if (!fullName) fullName = dirInfo.directory.fullName;
        usn = dirInfo.directory.usn || null;
        department = dirInfo.directory.department || department;
        batch = dirInfo.directory.batch || batch;
      }
    } catch {
      // Fallback
    }

    if (!fullName) {
      fullName = "Campus Lead";
    }

    const club = new CampusClub();
    club.id = `club-${randomUUID().slice(0, 8)}`;
    club.name = body.name.trim();
    club.category = body.category.trim();
    club.description = body.description.trim();
    club.overview = body.overview?.trim() || null;
    club.leadUserId = userId;
    club.leadName = fullName;
    club.meetingSchedule = body.meetingSchedule?.trim() || null;
    club.roomOrVenue = body.roomOrVenue?.trim() || null;
    club.contactEmail = body.contactEmail?.trim() || null;
    club.bannerKey = body.bannerKey?.trim() || null;
    club.memberCount = 1;
    club.status = "ACTIVE";
    club.createdBy = userId;

    if (typeof body.achievements === "string" && body.achievements.trim()) {
      const rawText = body.achievements as string;
      const lines = rawText.split("\n").map((l: string) => l.trim()).filter(Boolean);
      club.achievementsData = lines.map((line: string) => ({
        id: `ach-${randomUUID().slice(0, 8)}`,
        clubId: club.id,
        title: line.replace(/^[•\-\*]\s*/, ""),
        description: "",
        badgeText: "Milestone 🏆",
        date: "2026",
      }));
    } else if (body.achievements && Array.isArray(body.achievements) && body.achievements.length > 0) {
      club.achievementsData = body.achievements
        .filter((a: any) => a && ((typeof a === "string" && a.trim()) || (typeof a === "object" && a.title && a.title.trim())))
        .map((a: any) => {
          if (typeof a === "string") {
            return {
              id: `ach-${randomUUID().slice(0, 8)}`,
              clubId: club.id,
              title: a.trim().replace(/^[•\-\*]\s*/, ""),
              description: "",
              badgeText: "Milestone 🏆",
              date: "2026",
            };
          }
          return {
            id: `ach-${randomUUID().slice(0, 8)}`,
            clubId: club.id,
            title: a.title.trim(),
            description: a.description?.trim() || "",
            badgeText: a.badgeText?.trim() || "Milestone 🏆",
            date: a.date?.trim() || "2026",
          };
        });
    } else {
      club.achievementsData = [];
    }

    const founderMember = {
      userId,
      fullName,
      clubRole: "Club Founder & Lead",
      department,
      batch,
      usn,
      initials: this.initials(fullName),
      isLead: true,
    };
    club.membersData = [founderMember];

    const saved = await this.data.saveClub(this.namespace, club);

    return {
      id: saved.id,
      name: saved.name,
      category: saved.category,
      description: saved.description,
      overview: saved.overview || null,
      leadUserId: saved.leadUserId,
      leadName: saved.leadName,
      meetingSchedule: saved.meetingSchedule,
      roomOrVenue: saved.roomOrVenue,
      contactEmail: saved.contactEmail,
      memberCount: saved.memberCount,
      bannerKey: saved.bannerKey,
      status: saved.status,
      isJoined: true,
      members: club.membersData,
      achievements: saved.achievementsData || [],
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.createClub userId=${userId}`,
        "Could not create the club",
      );
    }
  }

  async getOpportunities(type?: OpportunityType): Promise<CampusOpportunityResDto[]> {
    try {
      this.logger.debug("getOpportunities");
      const list = await this.data.findOpportunities(this.namespace, type);
    const userIds = Array.from(new Set(list.map((o) => o.createdBy).filter((id) => id && id !== "system")));
    const [creatorMap, defaultAdmin] = await Promise.all([
      this.data.findCreatorProfiles(this.namespace, userIds),
      this.data.findDefaultPlacementAdmin(this.namespace),
    ]);

    const fallbackAdminId = defaultAdmin?.id || "22222222-2222-4222-8222-222222222224";

    return list.map((o) => {
      const creator = creatorMap.get(o.createdBy);
      const isSystem = !o.createdBy || o.createdBy === "system";
      const resolvedCreatorId = isSystem ? fallbackAdminId : (o.createdBy || fallbackAdminId);
      const resolvedName = creator?.fullName || (isSystem ? (defaultAdmin?.fullName || "Placement & Career Cell") : (o.company ? `${o.company} Recruiter` : "Campus Recruiter"));
      const resolvedRole = creator?.role || (isSystem ? "CAMPUS_ADMIN" : "Recruiter");
      const resolvedPhotoKey = creator?.photoKey || (isSystem ? defaultAdmin?.photoKey || null : null);
      const resolvedEmail = creator?.email || (isSystem ? defaultAdmin?.email || null : null);

      return {
        id: o.id,
        title: o.title,
        company: o.company,
        type: o.type,
        location: o.location,
        stipendOrSalary: o.stipendOrSalary,
        description: o.description,
        applyUrl: o.applyUrl,
        deadline: o.deadline ? new Date(o.deadline).toISOString() : null,
        createdBy: resolvedCreatorId,
        creatorName: resolvedName,
        creatorRole: resolvedRole,
        creatorPhotoKey: resolvedPhotoKey,
        creatorEmail: resolvedEmail,
      };
    });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        "ConnectService.getOpportunities",
        "Could not load opportunities",
      );
    }
  }

  async createOpportunity(userId: string, body: CreateOpportunityReqDto): Promise<CampusOpportunityResDto> {
    try {
      this.logger.debug(`createOpportunity userId=${userId}`);
      let deadlineDate: Date | null = null;
    if (body.deadline && body.deadline.trim()) {
      deadlineDate = new Date(body.deadline.trim());
      if (isNaN(deadlineDate.getTime())) {
        deadlineDate = null;
      }
    }

    let fullDescription = body.description.trim();
    if (body.skillsAndEligibility && body.skillsAndEligibility.trim()) {
      fullDescription += `\n\nSkills & Eligibility:\n${body.skillsAndEligibility.trim()}`;
    }

    const opp = new CampusOpportunity();
    opp.id = randomUUID();
    opp.title = body.title.trim();
    opp.company = body.company.trim();
    opp.type = body.type;
    opp.location = body.location.trim();
    opp.stipendOrSalary = body.stipendOrSalary?.trim() || null;
    opp.description = fullDescription;
    opp.applyUrl = body.applyUrl?.trim() || null;
    opp.deadline = deadlineDate;
    opp.createdBy = userId;

    const saved = await this.data.createOpportunity(this.namespace, opp);
    const creatorProfiles = await this.data.findCreatorProfiles(this.namespace, [userId]);
    const creator = creatorProfiles.get(userId);

    return {
      id: saved.id,
      title: saved.title,
      company: saved.company,
      type: saved.type,
      location: saved.location,
      stipendOrSalary: saved.stipendOrSalary,
      description: saved.description,
      applyUrl: saved.applyUrl,
      deadline: saved.deadline ? new Date(saved.deadline).toISOString() : null,
      createdBy: saved.createdBy,
      creatorName: creator?.fullName || null,
      creatorRole: creator?.role || null,
      creatorPhotoKey: creator?.photoKey || null,
      creatorEmail: creator?.email || null,
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.createOpportunity userId=${userId}`,
        "Could not publish the opportunity",
      );
    }
  }

  async getMembers(
    currentUserId?: string,
    options?: {
      role?: string;
      batch?: string;
      query?: string;
    },
  ): Promise<ConnectMemberResDto[]> {
    try {
      this.logger.debug(`getMembers currentUserId=${currentUserId ?? "none"}`);
      const list = await this.data.searchMembers(this.namespace, options || {});
      // Exclude the current user so they never see their own profile in discovery
    const filteredList = currentUserId
      ? list.filter((item) => item.user.id !== currentUserId)
      : list;

    let connections: CampusConnection[] = [];
    if (currentUserId) {
      try {
        connections = await this.data.findConnectionsForUser(this.namespace, currentUserId);
      } catch {
        connections = [];
      }
    }
    const connectionMap = new Map<
      string,
      { status: string; connectionId: string; isRequester: boolean }
    >();
    connections.forEach((c) => {
      const isRequester = c.requesterUserId === currentUserId;
      const otherId = isRequester ? c.receiverUserId : c.requesterUserId;
      connectionMap.set(otherId, {
        status: c.status,
        connectionId: c.id,
        isRequester,
      });
    });

    return filteredList.map(({ user, directory, profile }) => {
      const email = directory.collegeEmail || null;
      const handle = email
        ? `@${email.split("@")[0]}`
        : `@${directory.fullName.toLowerCase().replace(/\s+/g, "_")}`;

      const connInfo = connectionMap.get(user.id);
      let status: "NONE" | "PENDING" | "INCOMING_REQUEST" | "ACCEPTED" = "NONE";
      if (connInfo) {
        if (connInfo.status === ConnectionStatus.ACCEPTED) {
          status = "ACCEPTED";
        } else if (connInfo.status === ConnectionStatus.PENDING) {
          status = connInfo.isRequester ? "PENDING" : "INCOMING_REQUEST";
        }
      }

      return {
        userId: user.id,
        fullName: directory.fullName,
        role: directory.role,
        batch: directory.batch ? `Batch ${directory.batch}` : null,
        department: directory.department,
        initials: this.initials(directory.fullName),
        photoKey: profile?.photoKey ?? null,
        usn: directory.usn ?? null,
        program: directory.program ?? "Bachelor of Technology",
        email,
        handle,
        connectionId: connInfo?.connectionId ?? null,
        connectionStatus: status,
      };
    });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.getMembers currentUserId=${currentUserId ?? "none"}`,
        "Could not load members",
      );
    }
  }

  async getMemberById(
    currentUserId: string,
    targetUserId: string,
  ): Promise<ConnectMemberResDto> {
    try {
      this.logger.debug(`getMemberById currentUserId=${currentUserId} targetUserId=${targetUserId}`);
      const member = await this.data.findMemberById(this.namespace, targetUserId);
    if (!member) {
      throw new HttpException("Member not found", HttpStatus.NOT_FOUND);
    }

    const { user, directory, profile } = member;
    const email = directory.collegeEmail || null;
    const handle = email
      ? `@${email.split("@")[0]}`
      : `@${directory.fullName.toLowerCase().replace(/\s+/g, "_")}`;

    let status: "NONE" | "PENDING" | "INCOMING_REQUEST" | "ACCEPTED" = "NONE";
    let connectionId: string | null = null;
    try {
      const connection = await this.data.findConnection(
        this.namespace,
        currentUserId,
        targetUserId,
      );
      if (connection) {
        connectionId = connection.id;
        if (connection.status === ConnectionStatus.ACCEPTED) {
          status = "ACCEPTED";
        } else if (connection.status === ConnectionStatus.PENDING) {
          status = connection.requesterUserId === currentUserId ? "PENDING" : "INCOMING_REQUEST";
        }
      }
    } catch {
      status = "NONE";
    }

    return {
      userId: user.id,
      fullName: directory.fullName,
      role: directory.role,
      batch: directory.batch ? `Batch ${directory.batch}` : null,
      department: directory.department,
      initials: this.initials(directory.fullName),
      photoKey: profile?.photoKey ?? null,
      usn: directory.usn ?? null,
      program: directory.program ?? "Bachelor of Technology",
      email,
      handle,
      connectionId,
      connectionStatus: status,
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.getMemberById currentUserId=${currentUserId} targetUserId=${targetUserId}`,
        "Could not load member profile",
      );
    }
  }

  async connectWithMember(
    requesterId: string,
    receiverId: string,
  ): Promise<{ status: string; message: string }> {
    try {
      this.logger.debug(`connectWithMember requesterId=${requesterId} receiverId=${receiverId}`);
      if (requesterId === receiverId) {
        throw new HttpException("You cannot connect with yourself", HttpStatus.BAD_REQUEST);
      }

      const target = await this.data.findMemberById(this.namespace, receiverId);
    if (!target) {
      throw new HttpException("Target member does not exist", HttpStatus.NOT_FOUND);
    }

    const existing = await this.data.findConnection(
      this.namespace,
      requesterId,
      receiverId,
    );
    if (existing) {
      return {
        status: existing.status,
        message:
          existing.status === ConnectionStatus.ACCEPTED
            ? "Already connected"
            : "Connection request already pending",
      };
    }

    const conn = new CampusConnection();
    conn.id = randomUUID();
    conn.requesterUserId = requesterId;
    conn.receiverUserId = receiverId;
    conn.status = ConnectionStatus.PENDING;

    await this.data.saveConnection(this.namespace, conn);

    const requester = await this.data.findMemberById(this.namespace, requesterId);
    const requesterName = requester?.directory?.fullName || "Someone";
    void this.notifications.notify({
      userIds: [receiverId],
      category: NotificationCategory.CONNECT,
      type: NotificationType.CONNECTION_REQUEST,
      title: "New connection request",
      body: `${requesterName} wants to connect with you`,
      actorId: requesterId,
      data: {
        screen: "connect",
        connectionId: conn.id,
        requesterUserId: requesterId,
      },
    });

    return {
      status: "PENDING",
      message: "Connection request sent",
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.connectWithMember requesterId=${requesterId} receiverId=${receiverId}`,
        "Could not send connection request",
      );
    }
  }

  async getIncomingRequests(userId: string): Promise<IncomingConnectionResDto[]> {
    try {
      this.logger.debug(`getIncomingRequests userId=${userId}`);
      const list = await this.data.findIncomingRequests(this.namespace, userId);
    return list.map(({ connection, user, directory, profile }) => {
      const email = directory.collegeEmail || null;
      const handle = email
        ? `@${email.split("@")[0]}`
        : `@${directory.fullName.toLowerCase().replace(/\s+/g, "_")}`;

      return {
        connectionId: connection.id,
        requesterUserId: user.id,
        fullName: directory.fullName,
        role: directory.role,
        department: directory.department,
        batch: directory.batch ? `Batch ${directory.batch}` : null,
        program: directory.program ?? "Bachelor of Technology",
        initials: this.initials(directory.fullName),
        handle,
        photoKey: profile?.photoKey ?? null,
        createdAt: connection.createdAt ? new Date(connection.createdAt).toISOString() : new Date().toISOString(),
      };
    });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.getIncomingRequests userId=${userId}`,
        "Could not load connection requests",
      );
    }
  }

  async respondToConnectionRequest(
    userId: string,
    connectionId: string,
    action: "ACCEPT" | "DECLINE",
  ): Promise<{ status: string; message: string }> {
    try {
      this.logger.debug(
        `respondToConnectionRequest userId=${userId} connectionId=${connectionId} action=${action}`,
      );
      const conn = await this.data.findConnectionById(this.namespace, connectionId);
    if (!conn) {
      throw new HttpException("Connection request not found", HttpStatus.NOT_FOUND);
    }
    if (conn.receiverUserId !== userId) {
      throw new HttpException(
        "You are not the recipient of this connection request",
        HttpStatus.BAD_REQUEST,
      );
    }

    const nextStatus = action === "ACCEPT" ? ConnectionStatus.ACCEPTED : ConnectionStatus.REJECTED;
    await this.data.updateConnectionStatus(this.namespace, connectionId, nextStatus);

    if (action === "ACCEPT") {
      const accepter = await this.data.findMemberById(this.namespace, userId);
      const accepterName = accepter?.directory?.fullName || "Someone";
      void this.notifications.notify({
        userIds: [conn.requesterUserId],
        category: NotificationCategory.CONNECT,
        type: NotificationType.CONNECTION_ACCEPTED,
        title: "Connection accepted",
        body: `${accepterName} accepted your connection request`,
        actorId: userId,
        data: {
          screen: "connect",
          connectionId: conn.id,
          userId,
        },
      });
    }

    return {
      status: nextStatus,
      message: action === "ACCEPT" ? "Connection accepted!" : "Connection declined",
    };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.respondToConnectionRequest userId=${userId} connectionId=${connectionId}`,
        "Could not respond to connection request",
      );
    }
  }

  async getMyConnections(userId: string): Promise<ConnectMemberResDto[]> {
    try {
      this.logger.debug(`getMyConnections userId=${userId}`);
      const list = await this.data.findAcceptedConnections(this.namespace, userId);
    return list.map(({ user, directory, profile }) => {
      const email = directory.collegeEmail || null;
      const handle = email
        ? `@${email.split("@")[0]}`
        : `@${directory.fullName.toLowerCase().replace(/\s+/g, "_")}`;

      return {
        userId: user.id,
        fullName: directory.fullName,
        role: directory.role,
        batch: directory.batch ? `Batch ${directory.batch}` : null,
        department: directory.department,
        initials: this.initials(directory.fullName),
        photoKey: profile?.photoKey ?? null,
        usn: directory.usn ?? null,
        program: directory.program ?? "Bachelor of Technology",
        email,
        handle,
        connectionStatus: "ACCEPTED",
      };
    });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ConnectService.getMyConnections userId=${userId}`,
        "Could not load your connections",
      );
    }
  }
}
