import { randomUUID } from "crypto";
import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { BufferedFile } from "src/common/s3-client/file.model";
import { DocumentUploaderService } from "src/common/document-uploader/services/document-uploader.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DocumentRefType } from "src/modules/document/entity/enums/document-ref-type.enum";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { PROFILE_HANDLE_REGEX } from "../constants/profile.constants";
import { EducationItemReqDto } from "../dto/request/education-item.req.dto";
import { ExperienceItemReqDto } from "../dto/request/experience-item.req.dto";
import { SkillItemReqDto } from "../dto/request/skill-item.req.dto";
import { UpdateProfileReqDto } from "../dto/request/update-profile.req.dto";
import { ProfileResDto } from "../dto/response/profile.res.dto";
import { CampusDirectory } from "../entity/campus-directory.model";
import { ProfileVisibility } from "../entity/enums/profile-visibility.enum";
import { ResidencyStatus } from "../entity/enums/residency-status.enum";
import { UserProfile } from "../entity/profile.model";
import { EducationItem, ExperienceItem, SkillItem } from "../entity/profile-items";
import { UserDataService } from "./user-data.service";

@Injectable()
export class ProfileService {
  private readonly logger = new Logger(ProfileService.name);

  constructor(
    private readonly data: UserDataService,
    private readonly tenantContext: TenantContextService,
    private readonly documents: DocumentUploaderService,
  ) {}

  async getMine(userId: string): Promise<ProfileResDto> {
    try {
      this.logger.debug(`getMine userId=${userId}`);
      return await this.withProfile(userId, async (profile, directory) => this.toResponse(profile, directory));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.getMine userId=${userId}`, "Could not load your profile");
    }
  }

  async updateMine(userId: string, body: UpdateProfileReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`updateMine userId=${userId}`);
      return await this.withProfile(userId, async (profile, directory) => {
        const namespace = this.tenantContext.getTenantId();
        if (body.firstName !== undefined) {
          profile.firstName = this.clean(body.firstName);
        }
        if (body.lastName !== undefined) {
          profile.lastName = this.clean(body.lastName);
        }
        if (body.handle !== undefined) {
          profile.handle = await this.takeHandle(namespace, profile.userId, body.handle);
        }
        if (body.graduationYear !== undefined) {
          profile.graduationYear = body.graduationYear;
        }
        if (body.visibility !== undefined) {
          profile.visibility = body.visibility;
        }
        if (body.residency !== undefined) {
          profile.residency = body.residency;
          directory.isHostelite = body.residency === ResidencyStatus.HOSTEL_RESIDENT;
        }
        if (body.bio !== undefined) {
          profile.bio = this.clean(body.bio);
        }
        if (body.department !== undefined) {
          directory.department = this.clean(body.department);
        }
        if (body.batch !== undefined) {
          directory.batch = this.clean(body.batch);
        }
        if (body.usn !== undefined) {
          directory.usn = this.clean(body.usn) || directory.usn;
        }
        if (body.collegeEmail !== undefined) {
          directory.collegeEmail = this.clean(body.collegeEmail) || directory.collegeEmail;
        }
        const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim();
        if (fullName) {
          directory.fullName = fullName;
        }
        profile.updatedBy = userId;
        directory.updatedBy = userId;
        const saved = await this.data.transaction(namespace, async (repo) => {
          const next = await repo.saveProfile(profile);
          await repo.saveDirectory(directory);
          return next;
        });
        return this.toResponse(saved, directory);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.updateMine userId=${userId}`, "Could not update your profile");
    }
  }

  async uploadPhoto(userId: string, file: BufferedFile): Promise<ProfileResDto> {
    try {
      this.logger.debug(`uploadPhoto userId=${userId}`);
      if (!file?.buffer?.length) {
        throw new HttpException("A photo is required", HttpStatus.BAD_REQUEST);
      }
      if (!file.mimetype?.startsWith("image/")) {
        throw new HttpException("Upload an image", HttpStatus.BAD_REQUEST);
      }
      return await this.withProfile(userId, async (profile, directory) => {
        const namespace = this.tenantContext.getTenantId();
        const uploaded = await this.documents.uploadFile(namespace, file, {
          entityType: "profile",
          entityId: profile.id,
          refType: DocumentRefType.USER,
          refId: userId,
        });
        profile.photoDocumentId = uploaded.documentId;
        profile.photoKey = uploaded.key;
        profile.updatedBy = userId;
        const saved = await this.data.saveProfile(namespace, profile);
        return this.toResponse(saved, directory);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.uploadPhoto userId=${userId}`, "Could not upload your photo");
    }
  }

  async addEducation(userId: string, body: EducationItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`addEducation userId=${userId}`);
      return await this.mutateList<EducationItem>(userId, "education", (items) => {
        items.push({
          id: randomUUID(),
          school: body.school.trim(),
          degree: body.degree.trim(),
          startDate: body.startDate ?? null,
          endDate: body.endDate ?? null,
          visibility: body.visibility ?? ProfileVisibility.CAMPUS,
        });
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.addEducation userId=${userId}`, "Could not add education");
    }
  }

  async updateEducation(userId: string, itemId: string, body: EducationItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`updateEducation userId=${userId} itemId=${itemId}`);
      return await this.mutateList<EducationItem>(userId, "education", (items) => {
        const item = this.requireItem(items, itemId);
        item.school = body.school.trim();
        item.degree = body.degree.trim();
        item.startDate = body.startDate ?? null;
        item.endDate = body.endDate ?? null;
        item.visibility = body.visibility ?? item.visibility;
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProfileService.updateEducation userId=${userId} itemId=${itemId}`,
        "Could not update education",
      );
    }
  }

  async removeEducation(userId: string, itemId: string): Promise<ProfileResDto> {
    try {
      this.logger.debug(`removeEducation userId=${userId} itemId=${itemId}`);
      return await this.mutateList<EducationItem>(userId, "education", (items) => this.dropItem(items, itemId));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProfileService.removeEducation userId=${userId} itemId=${itemId}`,
        "Could not remove education",
      );
    }
  }

  async addExperience(userId: string, body: ExperienceItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`addExperience userId=${userId}`);
      return await this.mutateList<ExperienceItem>(userId, "experience", (items) => {
        const current = Boolean(body.current);
        items.push({
          id: randomUUID(),
          employer: body.employer.trim(),
          title: body.title.trim(),
          startDate: body.startDate ?? null,
          endDate: current ? null : body.endDate ?? null,
          current,
          visibility: body.visibility ?? ProfileVisibility.CAMPUS,
        });
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.addExperience userId=${userId}`, "Could not add experience");
    }
  }

  async updateExperience(userId: string, itemId: string, body: ExperienceItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`updateExperience userId=${userId} itemId=${itemId}`);
      return await this.mutateList<ExperienceItem>(userId, "experience", (items) => {
        const item = this.requireItem(items, itemId);
        const current = body.current ?? item.current;
        item.employer = body.employer.trim();
        item.title = body.title.trim();
        item.startDate = body.startDate ?? null;
        item.endDate = current ? null : body.endDate ?? null;
        item.current = current;
        item.visibility = body.visibility ?? item.visibility;
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProfileService.updateExperience userId=${userId} itemId=${itemId}`,
        "Could not update experience",
      );
    }
  }

  async removeExperience(userId: string, itemId: string): Promise<ProfileResDto> {
    try {
      this.logger.debug(`removeExperience userId=${userId} itemId=${itemId}`);
      return await this.mutateList<ExperienceItem>(userId, "experience", (items) => this.dropItem(items, itemId));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProfileService.removeExperience userId=${userId} itemId=${itemId}`,
        "Could not remove experience",
      );
    }
  }

  async addSkill(userId: string, body: SkillItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`addSkill userId=${userId}`);
      return await this.mutateList<SkillItem>(userId, "skills", (items) => {
        const name = body.name.trim();
        if (items.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
          throw new HttpException("That skill is already on your profile", HttpStatus.CONFLICT);
        }
        items.push({ id: randomUUID(), name });
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.addSkill userId=${userId}`, "Could not add skill");
    }
  }

  async removeSkill(userId: string, itemId: string): Promise<ProfileResDto> {
    try {
      this.logger.debug(`removeSkill userId=${userId} itemId=${itemId}`);
      return await this.mutateList<SkillItem>(userId, "skills", (items) => this.dropItem(items, itemId));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ProfileService.removeSkill userId=${userId} itemId=${itemId}`,
        "Could not remove skill",
      );
    }
  }

  private async mutateList<T extends EducationItem | ExperienceItem | SkillItem>(
    userId: string,
    field: "education" | "experience" | "skills",
    change: (items: T[]) => void,
  ): Promise<ProfileResDto> {
    return this.withProfile(userId, async (profile, directory) => {
      const items = this.list<T>(profile[field]);
      change(items);
      if (field === "education") {
        profile.education = items as EducationItem[];
      } else if (field === "experience") {
        profile.experience = items as ExperienceItem[];
      } else {
        profile.skills = items as SkillItem[];
      }
      profile.updatedBy = userId;
      const saved = await this.data.saveProfile(this.tenantContext.getTenantId(), profile);
      return this.toResponse(saved, directory);
    });
  }

  private async withProfile(
    userId: string,
    work: (profile: UserProfile, directory: CampusDirectory) => Promise<ProfileResDto>,
  ): Promise<ProfileResDto> {
    const namespace = this.tenantContext.getTenantId();
    const user = await this.data.findUserById(namespace, userId);
    if (!user) {
      throw new HttpException("No campus account was found for this login", HttpStatus.NOT_FOUND);
    }
    const directory = await this.data.findDirectoryById(namespace, user.directoryId);
    if (!directory) {
      throw new HttpException("No campus directory row was found for this login", HttpStatus.NOT_FOUND);
    }
    const profile = (await this.data.findProfileByUserId(namespace, userId)) ?? (await this.createProfile(namespace, userId, directory));
    return work(profile, directory);
  }

  private async createProfile(namespace: string, userId: string, directory: CampusDirectory): Promise<UserProfile> {
    const [firstName, ...rest] = (directory.fullName || "").trim().split(/\s+/);
    const profile = new UserProfile();
    profile.id = randomUUID();
    profile.userId = userId;
    profile.firstName = firstName || null;
    profile.lastName = rest.join(" ") || null;
    profile.handle = await this.reserveHandle(namespace, userId, this.handleFromEmail(directory.collegeEmail));
    profile.graduationYear = this.yearFromBatch(directory.batch);
    profile.visibility = ProfileVisibility.CAMPUS;
    profile.residency = directory.isHostelite ? ResidencyStatus.HOSTEL_RESIDENT : ResidencyStatus.NOT_SET;
    profile.bio = `${directory.role || "Student"} · ${directory.department || "Engineering"} (USN: ${directory.usn || "N/A"})`;
    profile.photoDocumentId = null;
    profile.photoKey = null;
    profile.education = directory.department
      ? [
          {
            id: randomUUID(),
            school: "Campus Institute",
            degree: `B.E. in ${directory.department}`,
            startDate: directory.batch ? `${Number(directory.batch) - 4}-08-01` : null,
            endDate: directory.batch ? `${directory.batch}-06-30` : null,
            visibility: ProfileVisibility.CAMPUS,
          },
        ]
      : [];
    profile.experience = [];
    profile.skills = [
      { id: randomUUID(), name: directory.department || "Engineering" },
      { id: randomUUID(), name: "Problem Solving" },
    ];
    profile.createdBy = userId;
    profile.updatedBy = userId;
    return this.data.saveProfile(namespace, profile);
  }

  private async reserveHandle(namespace: string, userId: string, raw: string): Promise<string> {
    try {
      return await this.takeHandle(namespace, userId, raw);
    } catch (error) {
      if (!(error instanceof HttpException) || error.getStatus() !== HttpStatus.CONFLICT) {
        throw error;
      }
      return this.takeHandle(namespace, userId, `${raw.slice(0, 34)}_${randomUUID().slice(0, 4)}`);
    }
  }

  private async takeHandle(namespace: string, userId: string, raw: string): Promise<string> {
    const handle = raw.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
    if (!PROFILE_HANDLE_REGEX.test(handle)) {
      throw new HttpException("Handle must be 3 to 40 letters, numbers, or underscores", HttpStatus.BAD_REQUEST);
    }
    const taken = await this.data.findProfileByHandle(namespace, handle);
    if (taken && taken.userId !== userId) {
      throw new HttpException("That handle is already used on this campus", HttpStatus.CONFLICT);
    }
    return handle;
  }

  private handleFromEmail(email: string): string {
    const local = email.split("@")[0] ?? "campus";
    const handle = local.toLowerCase().replace(/[^a-z0-9_]/g, "_");
    return handle.length >= 3 ? handle.slice(0, 40) : `${handle}_campus`.slice(0, 40);
  }

  private yearFromBatch(batch: string | null): number | null {
    const match = batch?.match(/\d{4}/);
    if (!match) {
      return null;
    }
    const year = Number(match[0]);
    return year >= 1990 && year <= 2100 ? year : null;
  }

  private clean(value: string): string | null {
    const next = value.trim();
    return next.length ? next : null;
  }

  private list<T>(value: unknown): T[] {
    if (Array.isArray(value)) {
      return [...value] as T[];
    }
    if (typeof value === "string" && value.trim()) {
      try {
        const parsed = JSON.parse(value) as unknown;
        return Array.isArray(parsed) ? (parsed as T[]) : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  private requireItem<T extends { id: string }>(items: T[], itemId: string): T {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) {
      throw new HttpException("That item is not on your profile", HttpStatus.NOT_FOUND);
    }
    return item;
  }

  private dropItem<T extends { id: string }>(items: T[], itemId: string): void {
    const index = items.findIndex((entry) => entry.id === itemId);
    if (index < 0) {
      throw new HttpException("That item is not on your profile", HttpStatus.NOT_FOUND);
    }
    items.splice(index, 1);
  }

  private toResponse(profile: UserProfile, directory: CampusDirectory): ProfileResDto {
    const [first, ...rest] = (directory.fullName || "").trim().split(/\s+/);
    const firstName = profile.firstName || first || null;
    const lastName = profile.lastName || (rest.length ? rest.join(" ") : null);
    const graduationYear = profile.graduationYear || this.yearFromBatch(directory.batch);
    const bio = profile.bio || `${directory.role || "Campus Member"} · ${directory.department || "Engineering"}`;

    return {
      id: profile.id,
      usn: directory.usn,
      collegeEmail: directory.collegeEmail,
      role: directory.role,
      department: directory.department,
      batch: directory.batch,
      firstName,
      lastName,
      handle: profile.handle,
      graduationYear,
      visibility: profile.visibility,
      residency: profile.residency,
      bio,
      photoDocumentId: profile.photoDocumentId,
      photoKey: profile.photoKey,
      education: this.list<EducationItem>(profile.education),
      experience: this.list<ExperienceItem>(profile.experience),
      skills: this.list<SkillItem>(profile.skills),
    };
  }
}