import { randomUUID } from "crypto";
import {
  CAMPUS_RECRUITER_NAME,
  CLUB_ID_PREFIX,
  DEFAULT_PROGRAM,
  NEW_CLUB_MEMBER_COUNT,
  RECRUITER_NAME_SUFFIX,
  RECRUITER_ROLE,
  SYSTEM_CREATOR_ROLE,
} from "../constants/connect.constants";
import { CreateClubReqDto } from "../dto/request/create-club.req.dto";
import { CreateEventReqDto } from "../dto/request/create-event.req.dto";
import { CreateOpportunityReqDto } from "../dto/request/create-opportunity.req.dto";
import { CampusClubResDto } from "../dto/response/campus-club.res.dto";
import { CampusEventResDto } from "../dto/response/campus-event.res.dto";
import { CampusOpportunityResDto } from "../dto/response/campus-opportunity.res.dto";
import { ConnectMemberResDto } from "../dto/response/connect-member.res.dto";
import { IncomingConnectionResDto } from "../dto/response/incoming-connection.res.dto";
import { CampusClub } from "../entity/campus-club.model";
import { CampusConnection } from "../entity/campus-connection.model";
import { CampusEvent } from "../entity/campus-event.model";
import { CampusOpportunity } from "../entity/campus-opportunity.model";
import { ClubStatus } from "../entity/enums/club-status.enum";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { EventStatus } from "../entity/enums/event-status.enum";
import { MemberConnectionStatus } from "../entity/enums/member-connection-status.enum";
import {
  buildInitials,
  buildMemberHandle,
  buildShortId,
  formatBatchLabel,
  formatEventDate,
  formatEventTime,
  isSystemCreator,
} from "../helpers/connect-format.helper";
import type {
  ClubAchievementItem,
  ClubMemberItem,
  ClubSeed,
  ConnectionMemberRecord,
  CreatorProfile,
  MemberRecord,
  PlacementAdminProfile,
} from "../types/connect.types";

export class ConnectMapper {
  static toEventResponse(event: CampusEvent): CampusEventResDto {
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      venue: event.venue,
      startsAt: new Date(event.startsAt).toISOString(),
      endsAt: new Date(event.endsAt).toISOString(),
      capacity: event.capacity,
      registeredCount: event.registeredCount,
      bannerKey: event.bannerKey,
      bannerUrl: null,
      status: event.status,
      formattedDate: formatEventDate(event.startsAt),
      formattedTime: `${formatEventTime(event.startsAt)} - ${formatEventTime(event.endsAt)}`,
      createdBy: event.createdBy,
    };
  }

  static toEventEntity(body: CreateEventReqDto, userId: string, startsAt: Date, endsAt: Date): CampusEvent {
    const event = new CampusEvent();
    event.id = randomUUID();
    event.title = body.title.trim();
    event.description = body.description.trim();
    event.venue = body.venue.trim();
    event.startsAt = startsAt;
    event.endsAt = endsAt;
    event.capacity = body.capacity ?? null;
    event.registeredCount = 0;
    event.bannerKey = body.bannerKey?.trim() || null;
    event.status = EventStatus.UPCOMING;
    event.createdBy = userId;
    return event;
  }

  static toClubResponse(
    club: CampusClub,
    isJoined: boolean,
    members: ClubMemberItem[],
    achievements: ClubAchievementItem[],
  ): CampusClubResDto {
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
  }

  static toClubEntity(body: CreateClubReqDto, userId: string, leadName: string): CampusClub {
    const club = new CampusClub();
    club.id = buildShortId(CLUB_ID_PREFIX);
    club.name = body.name.trim();
    club.category = body.category.trim();
    club.description = body.description.trim();
    club.overview = body.overview?.trim() || null;
    club.leadUserId = userId;
    club.leadName = leadName;
    club.meetingSchedule = body.meetingSchedule?.trim() || null;
    club.roomOrVenue = body.roomOrVenue?.trim() || null;
    club.contactEmail = body.contactEmail?.trim() || null;
    club.bannerKey = body.bannerKey?.trim() || null;
    club.memberCount = NEW_CLUB_MEMBER_COUNT;
    club.status = ClubStatus.ACTIVE;
    club.createdBy = userId;
    return club;
  }

  static toClubSeedEntities(seeds: ClubSeed[]): CampusClub[] {
    return seeds.map((seed) => {
      const club = new CampusClub();
      Object.assign(club, seed);
      return club;
    });
  }

  static toOpportunityEntity(body: CreateOpportunityReqDto, userId: string, description: string, deadline: Date | null): CampusOpportunity {
    const opportunity = new CampusOpportunity();
    opportunity.id = randomUUID();
    opportunity.title = body.title.trim();
    opportunity.company = body.company.trim();
    opportunity.type = body.type;
    opportunity.location = body.location.trim();
    opportunity.stipendOrSalary = body.stipendOrSalary?.trim() || null;
    opportunity.description = description;
    opportunity.applyUrl = body.applyUrl?.trim() || null;
    opportunity.deadline = deadline;
    opportunity.createdBy = userId;
    return opportunity;
  }

  static toOpportunityResponse(
    opportunity: CampusOpportunity,
    creator: CreatorProfile | undefined,
  ): CampusOpportunityResDto {
    return {
      id: opportunity.id,
      title: opportunity.title,
      company: opportunity.company,
      type: opportunity.type,
      location: opportunity.location,
      stipendOrSalary: opportunity.stipendOrSalary,
      description: opportunity.description,
      applyUrl: opportunity.applyUrl,
      deadline: opportunity.deadline ? new Date(opportunity.deadline).toISOString() : null,
      createdBy: opportunity.createdBy,
      creatorName: creator?.fullName || null,
      creatorRole: creator?.role || null,
      creatorPhotoKey: creator?.photoKey || null,
      creatorEmail: creator?.email || null,
    };
  }

  static toListedOpportunityResponse(
    opportunity: CampusOpportunity,
    creator: CreatorProfile | undefined,
    defaultAdmin: PlacementAdminProfile,
  ): CampusOpportunityResDto {
    const isSystem = isSystemCreator(opportunity.createdBy);
    const fallbackAdminId = defaultAdmin.id;
    const resolvedCreatorId = isSystem ? fallbackAdminId : (opportunity.createdBy || fallbackAdminId);
    const resolvedName = creator?.fullName || (isSystem ? defaultAdmin.fullName : (opportunity.company ? `${opportunity.company} ${RECRUITER_NAME_SUFFIX}` : CAMPUS_RECRUITER_NAME));
    const resolvedRole = creator?.role || (isSystem ? SYSTEM_CREATOR_ROLE : RECRUITER_ROLE);
    const resolvedPhotoKey = creator?.photoKey || (isSystem ? defaultAdmin.photoKey || null : null);
    const resolvedEmail = creator?.email || (isSystem ? defaultAdmin.email || null : null);

    return {
      id: opportunity.id,
      title: opportunity.title,
      company: opportunity.company,
      type: opportunity.type,
      location: opportunity.location,
      stipendOrSalary: opportunity.stipendOrSalary,
      description: opportunity.description,
      applyUrl: opportunity.applyUrl,
      deadline: opportunity.deadline ? new Date(opportunity.deadline).toISOString() : null,
      createdBy: resolvedCreatorId,
      creatorName: resolvedName,
      creatorRole: resolvedRole,
      creatorPhotoKey: resolvedPhotoKey,
      creatorEmail: resolvedEmail,
    };
  }

  static toMemberResponse(
    record: MemberRecord,
    connectionStatus: MemberConnectionStatus,
    connectionId?: string | null,
  ): ConnectMemberResDto {
    const { user, directory, profile } = record;
    return {
      userId: user.id,
      fullName: directory.fullName,
      role: directory.role,
      batch: formatBatchLabel(directory.batch),
      department: directory.department,
      initials: buildInitials(directory.fullName),
      photoKey: profile?.photoKey ?? null,
      usn: directory.usn ?? null,
      program: directory.program ?? DEFAULT_PROGRAM,
      email: directory.collegeEmail || null,
      handle: buildMemberHandle(directory),
      ...(connectionId !== undefined ? { connectionId } : {}),
      connectionStatus,
    };
  }

  static toIncomingRequestResponse(record: ConnectionMemberRecord): IncomingConnectionResDto {
    const { connection, user, directory, profile } = record;
    return {
      connectionId: connection.id,
      requesterUserId: user.id,
      fullName: directory.fullName,
      role: directory.role,
      department: directory.department,
      batch: formatBatchLabel(directory.batch),
      program: directory.program ?? DEFAULT_PROGRAM,
      initials: buildInitials(directory.fullName),
      handle: buildMemberHandle(directory),
      photoKey: profile?.photoKey ?? null,
      createdAt: connection.createdAt ? new Date(connection.createdAt).toISOString() : new Date().toISOString(),
    };
  }

  static toConnectionEntity(requesterId: string, receiverId: string): CampusConnection {
    const connection = new CampusConnection();
    connection.id = randomUUID();
    connection.requesterUserId = requesterId;
    connection.receiverUserId = receiverId;
    connection.status = ConnectionStatus.PENDING;
    return connection;
  }
}
