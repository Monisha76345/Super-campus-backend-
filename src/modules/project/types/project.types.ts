import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ProjectCategory } from "../entity/enums/project-category.enum";
import { ProjectStatus } from "../entity/enums/project-status.enum";
import { ProjectApplication } from "../entity/project-application.model";
import { ProjectContribution } from "../entity/project-contribution.model";
import { ProjectMedia } from "../entity/project-media.model";
import { ProjectSkill } from "../entity/project-skill.model";
import { ProjectSupport } from "../entity/project-support.model";
import { Project } from "../entity/project.model";

export type ProjectMemberPayload = JwtPayload & {
  name?: string;
  fullName?: string;
  usn?: string;
};

export interface CampusDirectoryProfile {
  fullName: string | null;
  usn: string | null;
  role: string | null;
  department: string | null;
  batch: string | null;
}

export interface ProjectCreatorProfile {
  creatorName: string;
  creatorRole: string | null;
  creatorUsn: string | null;
  creatorDepartment?: string | null;
  creatorEmployeeId?: string | null;
  creatorBatch?: string | null;
}

export interface ProjectEntityParams {
  projectId: string;
  campusId: string;
  creatorId: string;
  creatorProfile: ProjectCreatorProfile;
  fundingTarget: number;
  actorId: string;
}

export interface ProjectListFilters {
  status?: ProjectStatus;
  category?: ProjectCategory;
  search?: string;
  creatorId?: string;
  domain?: string;
  supportOffered?: string;
  supportRequired?: string;
  excludedCreatorIds?: string[];
  excludedProjectIds?: string[];
}

export interface ProjectModerationTarget {
  exists: boolean;
  targetAuthorId: string | null;
  parentTargetId: string | null;
  contentSnapshot: string | null;
}

/** Project writes available inside one campus-database transaction. */
export interface ProjectTransaction {
  saveProject(row: Project): Promise<Project>;
  saveSkills(skills: ProjectSkill[]): Promise<ProjectSkill[]>;
  saveSupportNeeds(supports: ProjectSupport[]): Promise<ProjectSupport[]>;
  saveMedia(media: ProjectMedia[]): Promise<ProjectMedia[]>;
  saveContribution(contribution: ProjectContribution): Promise<ProjectContribution>;
  addFunding(projectId: string, amount: number, actorId: string): Promise<void>;
  saveApplication(application: ProjectApplication): Promise<ProjectApplication>;
  softDeleteProject(projectId: string, actorId: string): Promise<void>;
  softDeleteSkills(projectId: string, actorId: string): Promise<void>;
  softDeleteSupportNeeds(projectId: string, actorId: string): Promise<void>;
  softDeleteDocuments(projectId: string, actorId: string): Promise<void>;
}

export interface ProjectMemberIdentity {
  name: string;
  role: string;
}

export interface ProjectContributionEntityParams {
  contributionId: string;
  campusId: string;
  projectId: string;
  userId: string;
  contributorEmail: string | null;
  contributor: ProjectMemberIdentity;
  amount: number;
  orderId: string;
  transactionId: string;
  recordedAt: Date;
}

export interface ProjectApplicationEntityParams {
  applicationId: string;
  campusId: string;
  projectId: string;
  userId: string;
  applicantEmail: string | null;
  applicantUsn: string | null;
  applicant: ProjectMemberIdentity;
  appliedAt: Date;
}

export interface ProjectDocumentUpload {
  uri?: string;
  name?: string;
}

export interface ProjectChildEntityParams {
  projectId: string;
  actorId: string;
}
