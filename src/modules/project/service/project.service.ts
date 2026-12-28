import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { getAuditContext } from "src/core/audit/audit-context";
import { JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { ModerationTargetType } from "src/modules/moderation/entity/enums/moderation-target-type.enum";
import { ModerationPolicyService } from "src/modules/moderation/service/moderation-policy.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { UserDirectoryService } from "src/modules/user/service/user-directory.service";
import {
  CONTRIBUTION_AMOUNT_INVALID_MESSAGE,
  MINE_FILTER_TRUE_VALUES,
  PROJECT_APPLICATION_NOTIFICATION_TITLE,
  PROJECT_DELETE_FORBIDDEN_MESSAGE,
  PROJECT_NOTIFICATION_SCREEN,
  PROJECT_STATUS_UPDATE_FORBIDDEN_MESSAGE,
  PROJECT_UPDATE_FORBIDDEN_MESSAGE,
  ROLE_APPLIED_REQUIRED_MESSAGE,
  projectNotFoundMessage,
} from "../constants/project.constants";
import { ApplyToProjectReqDto } from "../dto/request/apply-to-project.req.dto";
import { CreateProjectReqDto } from "../dto/request/create-project.req.dto";
import { FundProjectReqDto } from "../dto/request/fund-project.req.dto";
import { ProjectQueryDto } from "../dto/request/project-query.dto";
import { UpdateProjectReqDto } from "../dto/request/update-project.req.dto";
import { ProjectApplicationResDto, ProjectFundResDto, ProjectResDto } from "../dto/response/project.res.dto";
import { ProjectStatus } from "../entity/enums/project-status.enum";
import { Project } from "../entity/project.model";
import { buildOrderId, buildTransactionId, resolveFundingTarget } from "../helpers/project-funding.helper";
import { canManageProject, resolveCreatorProfile, resolveMemberIdentity } from "../helpers/project-member.helper";
import { ProjectMapper } from "../mapper/project.mapper";
import { CampusDirectoryProfile, ProjectModerationTarget } from "../types/project.types";
import { ProjectDataService } from "./project-data.service";
import { PaginatedResult } from "src/core/common/types/pagination.types";
import { ProjectContributionResDto } from "../dto/response/project.res.dto";

@Injectable()
export class ProjectService {
  private readonly logger = new Logger(ProjectService.name);

  constructor(
    private readonly data: ProjectDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
    private readonly userDirectory: UserDirectoryService,
    @Inject(forwardRef(() => ModerationPolicyService)) private readonly moderation: ModerationPolicyService,
  ) {}

  async createProject(user: JwtPayload, dto: CreateProjectReqDto): Promise<ProjectResDto> {
    try {
      this.logger.debug(`User ${user.sub} is creating a project body=${JSON.stringify(redactSecrets(dto))}`);
      await this.moderation.assertContentClean([dto.title, dto.shortDescription, dto.moreDetails]);
      const namespace = this.tenantContext.getTenantId();
      const projectId = randomUUID();
      const childParams = { projectId, actorId: user.sub };

      const directory = await this.resolveDirectoryProfile(namespace, user);
      const project = ProjectMapper.toEntity(dto, {
        projectId,
        campusId: namespace,
        creatorId: user.sub,
        creatorProfile: resolveCreatorProfile(user, directory),
        fundingTarget: resolveFundingTarget(dto.fundingTarget, dto.supportNeeds),
        actorId: user.sub,
      });

      await this.data.transaction(namespace, async (tx) => {
        await tx.saveProject(project);

        if (dto.skills && dto.skills.length > 0) {
          await tx.saveSkills(ProjectMapper.toSkillEntities(dto.skills, childParams));
        }

        if (dto.supportNeeds && dto.supportNeeds.length > 0) {
          await tx.saveSupportNeeds(ProjectMapper.toSupportEntities(dto.supportNeeds, childParams));
        }

        if (dto.pdfDocument && typeof dto.pdfDocument === "object") {
          await tx.saveMedia([ProjectMapper.toDocumentMediaEntity(dto.pdfDocument, childParams)]);
        }
      });

      const fetched = await this.data.findById(namespace, projectId);
      this.logger.log(`Created project "${project.title}" (${projectId}) on campus ${namespace}`);
      return ProjectMapper.toResponse(fetched!);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.createProject userId=${user.sub}`, "Could not create the project");
    }
  }

  async findAll(user: JwtPayload, query: ProjectQueryDto): Promise<PaginatedResult<ProjectResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is listing projects query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const creatorId = query.mine && MINE_FILTER_TRUE_VALUES.includes(query.mine) ? user.sub : undefined;
      const excludedCreatorIds = creatorId
        ? []
        : await this.moderation.getExcludedUserIds(namespace, user.sub);
      const excludedProjectIds = creatorId
        ? []
        : await this.moderation.getReportedTargetIds(namespace, user.sub, ModerationTargetType.PROJECT);

      const [projects, total] = await this.data.findPage(
        namespace,
        {
          status: query.status,
          category: query.category,
          search: query.search,
          creatorId,
          domain: query.domain,
          supportOffered: query.supportOffered,
          supportRequired: query.supportRequired,
          excludedCreatorIds,
          excludedProjectIds,
        },
        toPageWindow(query),
      );

      return paginated(projects.map(ProjectMapper.toResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.findAll userId=${user.sub}`, "Could not load the projects");
    }
  }

  async findMyProjects(user: JwtPayload, query: PaginationQueryDto): Promise<PaginatedResult<ProjectResDto>> {
    try {
      this.logger.debug(`User ${user.sub} is listing their own projects query=${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const [projects, total] = await this.data.findPage(namespace, { creatorId: user.sub }, toPageWindow(query));
      return paginated(projects.map(ProjectMapper.toResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.findMyProjects userId=${user.sub}`, "Could not load your projects");
    }
  }

  async findById(id: string, viewerUserId?: string): Promise<ProjectResDto> {
    try {
      this.logger.debug(`Loading project ${id}`);
      const namespace = this.tenantContext.getTenantId();
      const project = await this.requireProject(namespace, id);
      if (viewerUserId && project.creatorId !== viewerUserId) {
        await this.moderation.assertNotBlocked(namespace, viewerUserId, project.creatorId);
      }
      return ProjectMapper.toResponse(project);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.findById projectId=${id}`, "Could not load the project");
    }
  }

  async updateStatus(user: JwtPayload, id: string, newStatus: ProjectStatus): Promise<ProjectResDto> {
    try {
      this.logger.debug(`User ${user.sub} is updating status of project ${id} body=${JSON.stringify({ status: newStatus })}`);
      const namespace = this.tenantContext.getTenantId();
      const project = await this.requireProject(namespace, id);

      if (!canManageProject(user, project.creatorId)) {
        throw new HttpException(PROJECT_STATUS_UPDATE_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }

      project.status = newStatus;
      project.updatedBy = user.sub;

      await this.data.save(namespace, project);
      this.logger.log(`Updated status of project ${id} to ${newStatus}`);

      const refreshed = await this.data.findById(namespace, id);
      return ProjectMapper.toResponse(refreshed!);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectService.updateStatus projectId=${id} userId=${user.sub}`,
        "Could not update the project status",
      );
    }
  }

  async updateProject(user: JwtPayload, id: string, dto: UpdateProjectReqDto): Promise<ProjectResDto> {
    try {
      this.logger.debug(`User ${user.sub} is editing project ${id} body=${JSON.stringify(redactSecrets(dto))}`);
      const namespace = this.tenantContext.getTenantId();
      const project = await this.requireProject(namespace, id);

      if (!canManageProject(user, project.creatorId)) {
        throw new HttpException(PROJECT_UPDATE_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }
      await this.moderation.assertContentClean([dto.title, dto.shortDescription, dto.moreDetails]);

      const fundingChanged = dto.fundingTarget !== undefined || dto.supportNeeds !== undefined;
      const fundingTarget = fundingChanged
        ? resolveFundingTarget(dto.fundingTarget, dto.supportNeeds)
        : Number(project.fundingTarget) || 0;
      ProjectMapper.applyUpdate(project, dto, fundingTarget, user.sub);
      const childParams = { projectId: id, actorId: user.sub };

      await this.data.transaction(namespace, async (tx) => {
        // Saved before the child rows change: the cascading relations would otherwise re-save the old children.
        await tx.saveProject(project);

        if (dto.skills !== undefined) {
          await tx.softDeleteSkills(id, user.sub);
          await tx.saveSkills(ProjectMapper.toSkillEntities(dto.skills ?? [], childParams));
        }

        if (dto.supportNeeds !== undefined) {
          await tx.softDeleteSupportNeeds(id, user.sub);
          await tx.saveSupportNeeds(ProjectMapper.toSupportEntities(dto.supportNeeds ?? [], childParams));
        }

        if (dto.pdfDocument !== undefined) {
          await tx.softDeleteDocuments(id, user.sub);
          if (dto.pdfDocument && typeof dto.pdfDocument === "object") {
            await tx.saveMedia([ProjectMapper.toDocumentMediaEntity(dto.pdfDocument, childParams)]);
          }
        }
      });

      this.logger.log(`Updated project ${id} on campus ${namespace}`);
      const refreshed = await this.requireProject(namespace, id);
      return ProjectMapper.toResponse(refreshed);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.updateProject projectId=${id} userId=${user.sub}`, "Could not update the project");
    }
  }

  async deleteProject(user: JwtPayload, id: string): Promise<void> {
    try {
      this.logger.debug(`User ${user.sub} is deleting project ${id}`);
      const namespace = this.tenantContext.getTenantId();
      const project = await this.requireProject(namespace, id);

      if (!canManageProject(user, project.creatorId)) {
        throw new HttpException(PROJECT_DELETE_FORBIDDEN_MESSAGE, HttpStatus.FORBIDDEN);
      }

      const actorId = getAuditContext().userId ?? user.sub;
      await this.data.transaction(namespace, (tx) => tx.softDeleteProject(id, actorId));
      this.logger.log(`Soft deleted project ${id} by user ${actorId}`);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.deleteProject projectId=${id} userId=${user.sub}`, "Could not delete the project");
    }
  }

  async fundProject(user: JwtPayload, id: string, body: FundProjectReqDto): Promise<ProjectFundResDto> {
    try {
      this.logger.debug(`User ${user.sub} is funding project ${id} body=${JSON.stringify(redactSecrets(body))}`);
      const namespace = this.tenantContext.getTenantId();
      const project = await this.requireProject(namespace, id);
      await this.moderation.assertNotBlocked(namespace, user.sub, project.creatorId);

      const amount = Number(body.amount);
      if (!amount || amount <= 0) {
        throw new HttpException(CONTRIBUTION_AMOUNT_INVALID_MESSAGE, HttpStatus.BAD_REQUEST);
      }

      const directory = await this.resolveDirectoryProfile(namespace, user);
      const contrib = ProjectMapper.toContributionEntity(body, {
        contributionId: randomUUID(),
        campusId: namespace,
        projectId: id,
        userId: user.sub,
        contributorEmail: user.email || null,
        contributor: resolveMemberIdentity(user, directory),
        amount,
        orderId: body.orderId || buildOrderId(Date.now()),
        transactionId: buildTransactionId(Date.now()),
        recordedAt: new Date(),
      });

      await this.data.transaction(namespace, async (tx) => {
        await tx.saveContribution(contrib);
        await tx.addFunding(project.id, amount, user.sub);
      });

      const refreshed = await this.data.findById(namespace, id);
      return {
        contribution: ProjectMapper.toContributionResponse(contrib),
        project: ProjectMapper.toResponse(refreshed!),
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.fundProject projectId=${id} userId=${user.sub}`, "Could not fund the project");
    }
  }

  async applyToProject(user: JwtPayload, id: string, body: ApplyToProjectReqDto): Promise<ProjectApplicationResDto> {
    try {
      this.logger.debug(`User ${user.sub} is applying to project ${id} body=${JSON.stringify(redactSecrets(body))}`);
      const namespace = this.tenantContext.getTenantId();
      const project = await this.requireProject(namespace, id);
      await this.moderation.assertNotBlocked(namespace, user.sub, project.creatorId);

      if (!body.roleApplied || !body.roleApplied.trim()) {
        throw new HttpException(ROLE_APPLIED_REQUIRED_MESSAGE, HttpStatus.BAD_REQUEST);
      }

      const directory = await this.resolveDirectoryProfile(namespace, user);
      const application = ProjectMapper.toApplicationEntity(body, {
        applicationId: randomUUID(),
        campusId: namespace,
        projectId: id,
        userId: user.sub,
        applicantEmail: user.email || null,
        applicantUsn: directory?.usn || null,
        applicant: resolveMemberIdentity(user, directory),
        appliedAt: new Date(),
      });

      const saved = await this.data.transaction(namespace, (tx) => tx.saveApplication(application));

      if (project.creatorId && project.creatorId !== user.sub) {
        void this.notifications.notify({
          userIds: [project.creatorId],
          category: NotificationCategory.PROJECTS,
          type: NotificationType.PROJECT_APPLICATION,
          title: PROJECT_APPLICATION_NOTIFICATION_TITLE,
          body: `${saved.applicantName} applied as ${saved.roleApplied} on ${project.title}`,
          actorId: user.sub,
          data: { screen: PROJECT_NOTIFICATION_SCREEN, projectId: project.id, applicationId: saved.id },
        });
      }

      return ProjectMapper.toApplicationResponse(saved);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.applyToProject projectId=${id} userId=${user.sub}`, "Could not submit the application");
    }
  }

  async getApplications(
    user: JwtPayload,
    projectId: string,
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<ProjectApplicationResDto>> {
    try {
      this.logger.debug(
        `User ${user.sub} is loading applications for project ${projectId} query=${JSON.stringify(redactSecrets(query))}`,
      );
      const namespace = this.tenantContext.getTenantId();
      const [applications, total] = await this.data.findApplicationsPage(namespace, projectId, toPageWindow(query));
      return paginated(applications.map(ProjectMapper.toApplicationResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectService.getApplications projectId=${projectId} userId=${user.sub}`,
        "Could not load the project applications",
      );
    }
  }

  async getContributions(
    user: JwtPayload,
    projectId: string,
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<ProjectContributionResDto>> {
    try {
      this.logger.debug(
        `User ${user.sub} is loading contributions for project ${projectId} query=${JSON.stringify(redactSecrets(query))}`,
      );
      const namespace = this.tenantContext.getTenantId();
      const [contributions, total] = await this.data.findContributionsPage(namespace, projectId, toPageWindow(query));
      return paginated(contributions.map(ProjectMapper.toContributionResponse), { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectService.getContributions projectId=${projectId} userId=${user.sub}`,
        "Could not load the project contributions",
      );
    }
  }

  private async requireProject(namespace: string, id: string): Promise<Project> {
    try {
      this.logger.debug(`Requiring project ${id} namespace=${namespace}`);
      const project = await this.data.findById(namespace, id);
      if (!project) {
        throw new HttpException(projectNotFoundMessage(id), HttpStatus.NOT_FOUND);
      }
      return project;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectService.requireProject projectId=${id}`, "Could not load the project");
    }
  }

  private async resolveDirectoryProfile(namespace: string, user: JwtPayload): Promise<CampusDirectoryProfile | null> {
    try {
      this.logger.debug(`Resolving campus directory profile for user ${user.sub} namespace=${namespace}`);
      try {
        return await this.userDirectory.findDirectoryForLogin(namespace, {
          userId: user.sub || undefined,
          collegeEmail: user.email || undefined,
        });
      } catch (lookupError) {
        const reason = lookupError instanceof Error ? lookupError.message : String(lookupError);
        this.logger.warn(
          `Campus directory lookup failed for user ${user.sub} namespace=${namespace}; continuing with token profile: ${reason}`,
        );
        return null;
      }
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectService.resolveDirectoryProfile userId=${user.sub}`,
        "Could not load your campus directory profile",
      );
    }
  }

  async getProjectForModeration(namespace: string, projectId: string): Promise<ProjectModerationTarget> {
    try {
      this.logger.debug(`Loading project ${projectId} for moderation in namespace ${namespace}`);
      const project = await this.data.findById(namespace, projectId);
      if (!project) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: project.creatorId,
        parentTargetId: null,
        contentSnapshot: `${project.title}: ${project.shortDescription}`,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectService.getProjectForModeration projectId=${projectId}`,
        "Could not inspect the project",
      );
    }
  }

  async removeProjectForModeration(namespace: string, projectId: string, actorId: string): Promise<boolean> {
    try {
      this.logger.debug(`Moderator ${actorId} removing project ${projectId} in namespace ${namespace}`);
      const project = await this.data.findById(namespace, projectId);
      if (!project) return false;
      await this.data.transaction(namespace, (tx) => tx.softDeleteProject(projectId, actorId));
      return true;
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectService.removeProjectForModeration projectId=${projectId}`,
        "Could not remove the project",
      );
    }
  }
}
