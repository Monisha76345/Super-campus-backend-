import { randomUUID } from "crypto";
import {
  DEFAULT_CONTRIBUTION_PAYMENT_METHOD,
  DEFAULT_PROJECT_DOCUMENT_NAME,
  DEFAULT_PROJECT_DURATION,
  DEFAULT_PROJECT_LOCATION,
} from "../constants/project.constants";
import { ApplyToProjectReqDto } from "../dto/request/apply-to-project.req.dto";
import { CreateProjectReqDto, ProjectSupportReqDto } from "../dto/request/create-project.req.dto";
import { FundProjectReqDto } from "../dto/request/fund-project.req.dto";
import { UpdateProjectReqDto } from "../dto/request/update-project.req.dto";
import {
  ProjectApplicationResDto,
  ProjectContributionResDto,
  ProjectResDto,
} from "../dto/response/project.res.dto";
import { ProjectApplicationStatus } from "../entity/enums/project-application-status.enum";
import { ProjectCategory } from "../entity/enums/project-category.enum";
import { ProjectFundingType } from "../entity/enums/project-funding-type.enum";
import { ProjectMediaType } from "../entity/enums/project-media-type.enum";
import { ProjectPaymentStatus } from "../entity/enums/project-payment-status.enum";
import { ProjectStatus } from "../entity/enums/project-status.enum";
import { ProjectVisibility } from "../entity/enums/project-visibility.enum";
import { ProjectApplication } from "../entity/project-application.model";
import { ProjectContribution } from "../entity/project-contribution.model";
import { ProjectMedia } from "../entity/project-media.model";
import { ProjectSkill } from "../entity/project-skill.model";
import { ProjectSupport } from "../entity/project-support.model";
import { Project } from "../entity/project.model";
import {
  ProjectApplicationEntityParams,
  ProjectChildEntityParams,
  ProjectContributionEntityParams,
  ProjectDocumentUpload,
  ProjectEntityParams,
} from "../types/project.types";

export class ProjectMapper {
  private static toIsoString(value: Date | string): string {
    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
  }

  static toResponse(row: Project): ProjectResDto {
    return {
      id: row.id,
      campusId: row.campusId,
      creatorId: row.creatorId,
      creatorName: row.creatorName ?? null,
      creatorUsn: row.creatorUsn ?? null,
      creatorRole: row.creatorRole ?? null,
      creatorDepartment: row.creatorDepartment ?? null,
      creatorEmployeeId: row.creatorEmployeeId ?? null,
      creatorBatch: row.creatorBatch ?? null,
      title: row.title,
      shortDescription: row.shortDescription,
      moreDetails: row.moreDetails ?? null,
      category: row.category,
      stage: row.stage,
      status: row.status,
      duration: row.duration,
      location: row.location,
      visibility: row.visibility,
      bannerUrl: row.bannerUrl ?? null,
      fundingTarget: Number(row.fundingTarget) || 0,
      fundingRaised: Number(row.fundingRaised) || 0,
      backersCount: Number(row.backersCount) || 0,
      skills: row.skills ? row.skills.map((s) => s.skillName) : [],
      supportNeeds: row.supportNeeds
        ? row.supportNeeds.map((s) => ({
            id: s.id,
            serviceType: s.serviceType,
            rolesNeeded: s.rolesNeeded ?? null,
            numberOfStudents: s.numberOfStudents ?? null,
            commitment: s.commitment ?? null,
            preferredSkills: s.preferredSkills ?? null,
            mentorDomain: s.mentorDomain ?? null,
            fundingDetails: s.fundingDetails ?? null,
          }))
        : [],
      media: row.media
        ? row.media.map((m) => ({
            id: m.id,
            mediaType: m.mediaType,
            fileUrl: m.fileUrl,
            fileName: m.fileName ?? null,
          }))
        : [],
      createdAt: ProjectMapper.toIsoString(row.createdAt),
      updatedAt: ProjectMapper.toIsoString(row.updatedAt),
    };
  }

  static toContributionResponse(row: ProjectContribution): ProjectContributionResDto {
    return {
      id: row.id,
      projectId: row.projectId,
      contributorName: row.contributorName,
      contributorRole: row.contributorRole,
      fundingType: row.fundingType,
      amount: Number(row.amount),
      paymentMethod: row.paymentMethod,
      transactionId: row.transactionId,
      paymentStatus: row.paymentStatus,
      createdAt: ProjectMapper.toIsoString(row.createdAt),
    };
  }

  static toApplicationResponse(row: ProjectApplication): ProjectApplicationResDto {
    return {
      id: row.id,
      projectId: row.projectId,
      applicantName: row.applicantName,
      applicantRole: row.applicantRole,
      applicantUsn: row.applicantUsn,
      roleApplied: row.roleApplied,
      message: row.message,
      status: row.status,
      createdAt: ProjectMapper.toIsoString(row.createdAt),
    };
  }

  static toEntity(dto: CreateProjectReqDto, params: ProjectEntityParams): Project {
    const project = new Project();
    project.id = params.projectId;
    project.campusId = params.campusId;
    project.creatorId = params.creatorId;
    Object.assign(project, params.creatorProfile);
    project.title = dto.title.trim();
    project.shortDescription = dto.shortDescription.trim();
    project.moreDetails = dto.moreDetails?.trim() || null;
    project.category = dto.category || ProjectCategory.ACADEMIC;
    project.stage = dto.stage;
    project.status = ProjectStatus.OPEN;
    project.duration = dto.duration?.trim() || DEFAULT_PROJECT_DURATION;
    project.location = dto.location?.trim() || DEFAULT_PROJECT_LOCATION;
    project.visibility = dto.visibility || ProjectVisibility.CAMPUS_ONLY;
    project.bannerUrl = dto.bannerUrl || null;
    project.fundingTarget = params.fundingTarget;
    project.fundingRaised = 0;
    project.backersCount = 0;
    project.createdBy = params.actorId;
    project.updatedBy = params.actorId;
    return project;
  }

  static applyUpdate(project: Project, dto: UpdateProjectReqDto, fundingTarget: number, actorId: string): Project {
    if (dto.title !== undefined) project.title = dto.title.trim();
    if (dto.shortDescription !== undefined) project.shortDescription = dto.shortDescription.trim();
    if (dto.moreDetails !== undefined) project.moreDetails = dto.moreDetails?.trim() || null;
    if (dto.category !== undefined) project.category = dto.category;
    if (dto.stage !== undefined) project.stage = dto.stage;
    if (dto.duration !== undefined) project.duration = dto.duration?.trim() || DEFAULT_PROJECT_DURATION;
    if (dto.location !== undefined) project.location = dto.location?.trim() || DEFAULT_PROJECT_LOCATION;
    if (dto.visibility !== undefined) project.visibility = dto.visibility;
    if (dto.bannerUrl !== undefined) project.bannerUrl = dto.bannerUrl || null;
    project.fundingTarget = fundingTarget;
    project.updatedBy = actorId;
    return project;
  }

  static toSkillEntities(skillNames: string[], params: ProjectChildEntityParams): ProjectSkill[] {
    return skillNames
      .filter((skillName) => skillName && skillName.trim().length > 0)
      .map((skillName) => {
        const row = new ProjectSkill();
        row.id = randomUUID();
        row.projectId = params.projectId;
        row.skillName = skillName.trim();
        row.createdBy = params.actorId;
        row.updatedBy = params.actorId;
        return row;
      });
  }

  static toSupportEntities(supportNeeds: ProjectSupportReqDto[], params: ProjectChildEntityParams): ProjectSupport[] {
    return supportNeeds.map((support) => {
      const row = new ProjectSupport();
      row.id = randomUUID();
      row.projectId = params.projectId;
      row.serviceType = support.serviceType;
      row.rolesNeeded = support.rolesNeeded?.trim() || null;
      row.numberOfStudents = support.numberOfStudents?.trim() || null;
      row.commitment = support.commitment?.trim() || null;
      row.preferredSkills = support.preferredSkills?.trim() || null;
      row.mentorDomain = support.mentorDomain?.trim() || null;
      row.fundingDetails = support.fundingDetails?.trim() || null;
      row.createdBy = params.actorId;
      row.updatedBy = params.actorId;
      return row;
    });
  }

  static toDocumentMediaEntity(document: ProjectDocumentUpload, params: ProjectChildEntityParams): ProjectMedia {
    const row = new ProjectMedia();
    row.id = randomUUID();
    row.projectId = params.projectId;
    row.mediaType = ProjectMediaType.DOCUMENT;
    row.fileUrl = document.uri || "";
    row.fileName = document.name || DEFAULT_PROJECT_DOCUMENT_NAME;
    row.createdBy = params.actorId;
    row.updatedBy = params.actorId;
    return row;
  }

  static toContributionEntity(body: FundProjectReqDto, params: ProjectContributionEntityParams): ProjectContribution {
    const row = new ProjectContribution();
    row.id = params.contributionId;
    row.campusId = params.campusId;
    row.projectId = params.projectId;
    row.userId = params.userId;
    row.contributorName = params.contributor.name;
    row.contributorEmail = params.contributorEmail;
    row.contributorRole = params.contributor.role;
    row.fundingType = body.fundingType || ProjectFundingType.CROWDFUNDING;
    row.amount = params.amount;
    row.paymentMethod = body.paymentMethod || DEFAULT_CONTRIBUTION_PAYMENT_METHOD;
    row.orderId = params.orderId;
    row.transactionId = params.transactionId;
    row.paymentStatus = ProjectPaymentStatus.VERIFIED;
    row.notes = body.notes?.trim() || null;
    row.verifiedAt = params.recordedAt;
    row.createdAt = params.recordedAt;
    return row;
  }

  static toApplicationEntity(body: ApplyToProjectReqDto, params: ProjectApplicationEntityParams): ProjectApplication {
    const row = new ProjectApplication();
    row.id = params.applicationId;
    row.campusId = params.campusId;
    row.projectId = params.projectId;
    row.userId = params.userId;
    row.applicantName = params.applicant.name;
    row.applicantEmail = params.applicantEmail;
    row.applicantRole = params.applicant.role;
    row.applicantUsn = params.applicantUsn;
    row.supportId = body.supportId || null;
    row.roleApplied = body.roleApplied.trim();
    row.message = body.message?.trim() || null;
    row.status = ProjectApplicationStatus.PENDING;
    row.createdAt = params.appliedAt;
    return row;
  }
}
