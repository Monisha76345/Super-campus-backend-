import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DbClientService } from "src/core/database/db-client.service";
import { Project } from "../entity/project.model";
import { ProjectSkill } from "../entity/project-skill.model";
import { ProjectSupport } from "../entity/project-support.model";
import { ProjectMedia } from "../entity/project-media.model";
import { ProjectContribution } from "../entity/project-contribution.model";
import { ProjectApplication } from "../entity/project-application.model";
import { ProjectRepository } from "../repository/project.repository";
import { CampusDirectoryProfile, ProjectListFilters } from "../types/project.types";

@Injectable()
export class ProjectDataService {
  private readonly logger = new Logger(ProjectDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  async getDirectoryForUser(namespace: string, userId?: string, email?: string): Promise<CampusDirectoryProfile | null> {
    try {
      this.logger.debug(`Looking up campus directory profile for userId=${userId} namespace=${namespace}`);
      return await (await this.repo(namespace)).findDirectoryProfile(userId, email);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.getDirectoryForUser namespace=${namespace} userId=${userId}`,
        "Could not load the campus directory profile",
      );
    }
  }

  private async repo(namespace: string): Promise<ProjectRepository> {
    try {
      this.logger.debug(`Opening project repository for namespace=${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new ProjectRepository(manager);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.repo namespace=${namespace}`,
        "Could not connect to the campus database",
      );
    }
  }

  async save(namespace: string, row: Project): Promise<Project> {
    try {
      this.logger.debug(`Saving project ${row.id} namespace=${namespace}`);
      return await (await this.repo(namespace)).save(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.save namespace=${namespace} projectId=${row.id}`, "Could not save the project");
    }
  }

  async saveSkills(namespace: string, skills: ProjectSkill[]): Promise<ProjectSkill[]> {
    try {
      this.logger.debug(`Saving ${skills.length} project skills namespace=${namespace}`);
      return await (await this.repo(namespace)).saveSkills(skills);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.saveSkills namespace=${namespace}`, "Could not save the project skills");
    }
  }

  async saveSupportNeeds(namespace: string, supports: ProjectSupport[]): Promise<ProjectSupport[]> {
    try {
      this.logger.debug(`Saving ${supports.length} project support needs namespace=${namespace}`);
      return await (await this.repo(namespace)).saveSupportNeeds(supports);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.saveSupportNeeds namespace=${namespace}`,
        "Could not save the project support needs",
      );
    }
  }

  async saveMedia(namespace: string, media: ProjectMedia[]): Promise<ProjectMedia[]> {
    try {
      this.logger.debug(`Saving ${media.length} project media rows namespace=${namespace}`);
      return await (await this.repo(namespace)).saveMedia(media);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.saveMedia namespace=${namespace}`, "Could not save the project media");
    }
  }

  async findById(namespace: string, id: string): Promise<Project | null> {
    try {
      this.logger.debug(`Finding project ${id} namespace=${namespace}`);
      return await (await this.repo(namespace)).findById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.findById namespace=${namespace} projectId=${id}`, "Could not load the project");
    }
  }

  async findAll(namespace: string, options?: ProjectListFilters): Promise<Project[]> {
    try {
      this.logger.debug(`Listing projects namespace=${namespace} filters=${JSON.stringify(options ?? {})}`);
      return await (await this.repo(namespace)).findAll(options);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.findAll namespace=${namespace}`, "Could not load the projects");
    }
  }

  async softDelete(namespace: string, id: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`Soft deleting project ${id} by user ${actorId} namespace=${namespace}`);
      return await (await this.repo(namespace)).softDelete(id, actorId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.softDelete namespace=${namespace} projectId=${id} userId=${actorId}`,
        "Could not delete the project",
      );
    }
  }

  async saveContribution(namespace: string, contrib: ProjectContribution): Promise<ProjectContribution> {
    try {
      this.logger.debug(`Saving contribution ${contrib.id} for project ${contrib.projectId} namespace=${namespace}`);
      return await (await this.repo(namespace)).saveContribution(contrib);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.saveContribution namespace=${namespace} projectId=${contrib.projectId}`,
        "Could not save the contribution",
      );
    }
  }

  async findContributions(namespace: string, projectId: string): Promise<ProjectContribution[]> {
    try {
      this.logger.debug(`Listing contributions for project ${projectId} namespace=${namespace}`);
      return await (await this.repo(namespace)).findContributions(projectId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.findContributions namespace=${namespace} projectId=${projectId}`,
        "Could not load the contributions",
      );
    }
  }

  async saveApplication(namespace: string, app: ProjectApplication): Promise<ProjectApplication> {
    try {
      this.logger.debug(`Saving application ${app.id} for project ${app.projectId} namespace=${namespace}`);
      return await (await this.repo(namespace)).saveApplication(app);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.saveApplication namespace=${namespace} projectId=${app.projectId}`,
        "Could not save the application",
      );
    }
  }

  async findApplications(namespace: string, projectId: string): Promise<ProjectApplication[]> {
    try {
      this.logger.debug(`Listing applications for project ${projectId} namespace=${namespace}`);
      return await (await this.repo(namespace)).findApplications(projectId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.findApplications namespace=${namespace} projectId=${projectId}`,
        "Could not load the applications",
      );
    }
  }
}
