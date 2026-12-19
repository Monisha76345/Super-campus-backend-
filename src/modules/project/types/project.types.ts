import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ProjectCategory } from "../entity/enums/project-category.enum";
import { ProjectFundingType } from "../entity/enums/project-funding-type.enum";
import { ProjectStatus } from "../entity/enums/project-status.enum";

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
}

export interface FundProjectBody {
  amount: number;
  fundingType: ProjectFundingType;
  notes?: string;
  paymentMethod?: string;
  orderId?: string;
}

export interface ApplyToProjectBody {
  roleApplied: string;
  supportId?: string;
  message?: string;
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
