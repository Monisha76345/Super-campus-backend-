import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { PageWindow } from "src/core/common/types/pagination.types";
import { DbClientService } from "src/core/database/db-client.service";
import { Project } from "../entity/project.model";
import { ProjectContribution } from "../entity/project-contribution.model";
import { ProjectApplication } from "../entity/project-application.model";
import { ProjectRepository } from "../repository/project.repository";
import { ProjectListFilters, ProjectTransaction } from "../types/project.types";

@Injectable()
export class ProjectDataService {
  private readonly logger = new Logger(ProjectDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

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

  async transaction<T>(namespace: string, work: (tx: ProjectTransaction) => Promise<T>): Promise<T> {
    try {
      this.logger.debug(`Starting project transaction namespace=${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return await manager.transaction((txManager) => work(this.toTransaction(new ProjectRepository(txManager))));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.transaction namespace=${namespace}`, "Could not save the project changes");
    }
  }

  private toTransaction(repository: ProjectRepository): ProjectTransaction {
    return {
      saveProject: (row) => repository.save(row),
      saveSkills: (skills) => repository.saveSkills(skills),
      saveSupportNeeds: (supports) => repository.saveSupportNeeds(supports),
      saveMedia: (media) => repository.saveMedia(media),
      saveContribution: (contribution) => repository.saveContribution(contribution),
      addFunding: (projectId, amount, actorId) => repository.addFunding(projectId, amount, actorId),
      saveApplication: (application) => repository.saveApplication(application),
      softDeleteProject: (projectId, actorId) => repository.softDelete(projectId, actorId),
      softDeleteSkills: (projectId, actorId) => repository.softDeleteSkills(projectId, actorId),
      softDeleteSupportNeeds: (projectId, actorId) => repository.softDeleteSupportNeeds(projectId, actorId),
      softDeleteDocuments: (projectId, actorId) => repository.softDeleteDocuments(projectId, actorId),
    };
  }

  async save(namespace: string, row: Project): Promise<Project> {
    try {
      this.logger.debug(`Saving project ${row.id} namespace=${namespace}`);
      return await (await this.repo(namespace)).save(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.save namespace=${namespace} projectId=${row.id}`, "Could not save the project");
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

  async findPage(namespace: string, options: ProjectListFilters, window: PageWindow): Promise<[Project[], number]> {
    try {
      this.logger.debug(
        `Listing projects page namespace=${namespace} filters=${JSON.stringify(options)} skip=${window.skip} take=${window.take}`,
      );
      return await (await this.repo(namespace)).findPage(options, window);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProjectDataService.findPage namespace=${namespace}`, "Could not load the projects");
    }
  }

  async findContributionsPage(
    namespace: string,
    projectId: string,
    window: PageWindow,
  ): Promise<[ProjectContribution[], number]> {
    try {
      this.logger.debug(
        `Listing contributions page for project ${projectId} namespace=${namespace} skip=${window.skip} take=${window.take}`,
      );
      return await (await this.repo(namespace)).findContributionsPage(projectId, window);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.findContributionsPage namespace=${namespace} projectId=${projectId}`,
        "Could not load the contributions",
      );
    }
  }

  async findApplicationsPage(
    namespace: string,
    projectId: string,
    window: PageWindow,
  ): Promise<[ProjectApplication[], number]> {
    try {
      this.logger.debug(
        `Listing applications page for project ${projectId} namespace=${namespace} skip=${window.skip} take=${window.take}`,
      );
      return await (await this.repo(namespace)).findApplicationsPage(projectId, window);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProjectDataService.findApplicationsPage namespace=${namespace} projectId=${projectId}`,
        "Could not load the applications",
      );
    }
  }
}
