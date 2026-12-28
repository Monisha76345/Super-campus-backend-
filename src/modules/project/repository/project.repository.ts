import { EntityManager } from "typeorm";
import { PageWindow } from "src/core/common/types/pagination.types";
import { ProjectMediaType } from "../entity/enums/project-media-type.enum";
import { Project } from "../entity/project.model";
import { ProjectSkill } from "../entity/project-skill.model";
import { ProjectSupport } from "../entity/project-support.model";
import { ProjectMedia } from "../entity/project-media.model";
import { ProjectContribution } from "../entity/project-contribution.model";
import { ProjectApplication } from "../entity/project-application.model";
import { ProjectListFilters } from "../types/project.types";

export class ProjectRepository {
  constructor(private readonly manager: EntityManager) {}

  async save(row: Project): Promise<Project> {
    return this.manager.getRepository(Project).save(row);
  }

  async saveSkills(skills: ProjectSkill[]): Promise<ProjectSkill[]> {
    if (!skills.length) return [];
    return this.manager.getRepository(ProjectSkill).save(skills);
  }

  async saveSupportNeeds(supports: ProjectSupport[]): Promise<ProjectSupport[]> {
    if (!supports.length) return [];
    return this.manager.getRepository(ProjectSupport).save(supports);
  }

  async saveMedia(media: ProjectMedia[]): Promise<ProjectMedia[]> {
    if (!media.length) return [];
    return this.manager.getRepository(ProjectMedia).save(media);
  }

  async findById(id: string): Promise<Project | null> {
    return this.manager.getRepository(Project).findOne({
      where: { id },
      relations: ["skills", "supportNeeds", "media"],
    });
  }

  async findPage(options: ProjectListFilters, window: PageWindow): Promise<[Project[], number]> {
    const qb = this.manager
      .getRepository(Project)
      .createQueryBuilder("project")
      .leftJoinAndSelect("project.skills", "skills")
      .leftJoinAndSelect("project.supportNeeds", "supportNeeds")
      .leftJoinAndSelect("project.media", "media")
      .orderBy("project.createdAt", "DESC")
      .addOrderBy("project.id", "DESC");

    if (options?.status) {
      qb.andWhere("project.status = :status", { status: options.status });
    }

    if (options?.category) {
      qb.andWhere("project.category = :category", { category: options.category });
    }

    if (options?.creatorId) {
      qb.andWhere("project.creatorId = :creatorId", { creatorId: options.creatorId });
    }

    if (options?.domain && options.domain.trim()) {
      const dTerm = `%${options.domain.trim()}%`;
      qb.andWhere(
        "(skills.skillName LIKE :dTerm OR project.title LIKE :dTerm OR project.shortDescription LIKE :dTerm OR project.moreDetails LIKE :dTerm)",
        { dTerm },
      );
    }

    if (options?.supportOffered && options.supportOffered.trim()) {
      const offered = options.supportOffered.trim().toUpperCase();
      if (offered === "ALL" || offered === "ANY") {
        qb.andWhere(
          "supportNeeds.serviceType IN ('HIRE_STUDENTS', 'HIRE_MENTOR')"
        );
      } else {
        qb.andWhere("supportNeeds.serviceType = :offered", { offered });
      }
    }

    if (options?.supportRequired && options.supportRequired.trim()) {
      const req = options.supportRequired.trim().toUpperCase();
      if (req === "ALL" || req === "ANY") {
        qb.andWhere(
          "supportNeeds.serviceType IN ('COLLEGE_FUNDING', 'CROWDFUNDING')"
        );
      } else {
        qb.andWhere("supportNeeds.serviceType = :req", { req });
      }
    }

    if (options?.search && options.search.trim()) {
      const term = `%${options.search.trim()}%`;
      qb.andWhere(
        "(project.title LIKE :term OR project.shortDescription LIKE :term OR project.moreDetails LIKE :term OR skills.skillName LIKE :term)",
        { term },
      );
    }

    if (options?.excludedCreatorIds?.length) {
      qb.andWhere("project.creatorId NOT IN (:...excludedCreatorIds)", {
        excludedCreatorIds: options.excludedCreatorIds,
      });
    }

    if (options?.excludedProjectIds?.length) {
      qb.andWhere("project.id NOT IN (:...excludedProjectIds)", {
        excludedProjectIds: options.excludedProjectIds,
      });
    }

    return qb.skip(window.skip).take(window.take).getManyAndCount();
  }

  async softDelete(id: string, actorId: string): Promise<void> {
    await this.manager.getRepository(Project).update(id, {
      deletedBy: actorId,
      updatedBy: actorId,
    });
    await this.manager.getRepository(Project).softDelete(id);
  }

  async softDeleteSkills(projectId: string, actorId: string): Promise<void> {
    await this.softDeleteActiveChildren(ProjectSkill, projectId, actorId);
  }

  async softDeleteSupportNeeds(projectId: string, actorId: string): Promise<void> {
    await this.softDeleteActiveChildren(ProjectSupport, projectId, actorId);
  }

  async softDeleteDocuments(projectId: string, actorId: string): Promise<void> {
    await this.softDeleteActiveChildren(ProjectMedia, projectId, actorId, ProjectMediaType.DOCUMENT);
  }

  private async softDeleteActiveChildren(
    entity: typeof ProjectSkill | typeof ProjectSupport | typeof ProjectMedia,
    projectId: string,
    actorId: string,
    mediaType?: ProjectMediaType,
  ): Promise<void> {
    const qb = this.manager
      .createQueryBuilder()
      .update(entity)
      .set({ deletedAt: () => "CURRENT_TIMESTAMP(6)", deletedBy: actorId, updatedBy: actorId })
      .where("projectId = :projectId", { projectId })
      .andWhere("deletedAt IS NULL");
    if (mediaType) {
      qb.andWhere("mediaType = :mediaType", { mediaType });
    }
    await qb.execute();
  }

  async addFunding(projectId: string, amount: number, actorId: string): Promise<void> {
    await this.manager
      .createQueryBuilder()
      .update(Project)
      .set({
        fundingRaised: () => "fundingRaised + :amount",
        backersCount: () => "backersCount + 1",
        updatedBy: actorId,
      })
      .where("id = :id", { id: projectId })
      .setParameter("amount", amount)
      .execute();
  }

  async saveContribution(contrib: ProjectContribution): Promise<ProjectContribution> {
    return this.manager.getRepository(ProjectContribution).save(contrib);
  }

  async findContributionsPage(projectId: string, window: PageWindow): Promise<[ProjectContribution[], number]> {
    return this.manager
      .getRepository(ProjectContribution)
      .createQueryBuilder("c")
      .where("c.projectId = :projectId", { projectId })
      .orderBy("c.createdAt", "DESC")
      .addOrderBy("c.id", "DESC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }

  async saveApplication(app: ProjectApplication): Promise<ProjectApplication> {
    return this.manager.getRepository(ProjectApplication).save(app);
  }

  async findApplicationsPage(projectId: string, window: PageWindow): Promise<[ProjectApplication[], number]> {
    return this.manager
      .getRepository(ProjectApplication)
      .createQueryBuilder("a")
      .where("a.projectId = :projectId", { projectId })
      .orderBy("a.createdAt", "DESC")
      .addOrderBy("a.id", "DESC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
  }
}
