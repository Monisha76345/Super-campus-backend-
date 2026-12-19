import { randomUUID } from "crypto";
import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { BufferedFile } from "src/common/s3-client/file.model";
import { DocumentUploaderService } from "src/common/document-uploader/services/document-uploader.service";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { DocumentRefType } from "src/modules/document/entity/enums/document-ref-type.enum";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import {
  PROFILE_HANDLE_PATTERN,
  PROFILE_HANDLE_RETRY_PREFIX_LENGTH,
  PROFILE_HANDLE_RETRY_SUFFIX_LENGTH,
  USER_MESSAGES,
} from "../constants/user.constants";
import { EducationItemReqDto } from "../dto/request/education-item.req.dto";
import { ExperienceItemReqDto } from "../dto/request/experience-item.req.dto";
import { SkillItemReqDto } from "../dto/request/skill-item.req.dto";
import { UpdateProfileReqDto } from "../dto/request/update-profile.req.dto";
import { ProfileResDto } from "../dto/response/profile.res.dto";
import { CampusDirectory } from "../entity/campus-directory.model";
import { ResidencyStatus } from "../entity/enums/residency-status.enum";
import { UserProfile } from "../entity/profile.model";
import { EducationItem, ExperienceItem, SkillItem } from "../entity/profile-items";
import { cleanText, handleFromEmail, joinFullName, normalizeHandle, parseProfileList } from "../helpers/profile.helper";
import { UserMapper } from "../mapper/user.mapper";
import type { ProfileListField, ProfileListItem } from "../types/user.types";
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
      this.logger.debug(`User ${userId} is loading the profile`);
      return await this.withProfile(userId, async (profile, directory) => UserMapper.toProfile(profile, directory));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.getMine userId=${userId}`, "Could not load your profile");
    }
  }

  async updateMine(userId: string, body: UpdateProfileReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is updating the profile: ${JSON.stringify(redactSecrets(body))}`);
      return await this.withProfile(userId, async (profile, directory) => {
        const namespace = this.tenantContext.getTenantId();
        if (body.firstName !== undefined) {
          profile.firstName = cleanText(body.firstName);
        }
        if (body.lastName !== undefined) {
          profile.lastName = cleanText(body.lastName);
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
          profile.bio = cleanText(body.bio);
        }
        if (body.department !== undefined) {
          directory.department = cleanText(body.department);
        }
        if (body.batch !== undefined) {
          directory.batch = cleanText(body.batch);
        }
        if (body.usn !== undefined) {
          directory.usn = cleanText(body.usn) || directory.usn;
        }
        if (body.collegeEmail !== undefined) {
          directory.collegeEmail = cleanText(body.collegeEmail) || directory.collegeEmail;
        }
        const fullName = joinFullName(profile.firstName, profile.lastName);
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
        return UserMapper.toProfile(saved, directory);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.updateMine userId=${userId}`, "Could not update your profile");
    }
  }

  async uploadPhoto(userId: string, file: BufferedFile): Promise<ProfileResDto> {
    try {
      this.logger.debug(
        `User ${userId} is uploading a profile photo (${file?.mimetype ?? "unknown type"}, ${file?.buffer?.length ?? 0} bytes)`,
      );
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
        return UserMapper.toProfile(saved, directory);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.uploadPhoto userId=${userId}`, "Could not upload your profile photo");
    }
  }

  async addEducation(userId: string, body: EducationItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is adding education: ${JSON.stringify(redactSecrets(body))}`);
      return await this.mutateList<EducationItem>(userId, "education", (items) => {
        items.push(UserMapper.toEducationItem(body));
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.addEducation userId=${userId}`, "Could not add the education entry");
    }
  }

  async updateEducation(userId: string, itemId: string, body: EducationItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is updating education ${itemId}: ${JSON.stringify(redactSecrets(body))}`);
      return await this.mutateList<EducationItem>(userId, "education", (items) => {
        const item = this.requireItem(items, itemId);
        item.school = body.school.trim();
        item.degree = body.degree.trim();
        item.startDate = body.startDate ?? null;
        item.endDate = body.endDate ?? null;
        item.visibility = body.visibility ?? item.visibility;
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.updateEducation userId=${userId} itemId=${itemId}`, "Could not update the education entry");
    }
  }

  async removeEducation(userId: string, itemId: string): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is removing education ${itemId}`);
      return await this.mutateList<EducationItem>(userId, "education", (items) => this.dropItem(items, itemId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.removeEducation userId=${userId} itemId=${itemId}`, "Could not remove the education entry");
    }
  }

  async addExperience(userId: string, body: ExperienceItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is adding experience: ${JSON.stringify(redactSecrets(body))}`);
      return await this.mutateList<ExperienceItem>(userId, "experience", (items) => {
        items.push(UserMapper.toExperienceItem(body));
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.addExperience userId=${userId}`, "Could not add the experience entry");
    }
  }

  async updateExperience(userId: string, itemId: string, body: ExperienceItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is updating experience ${itemId}: ${JSON.stringify(redactSecrets(body))}`);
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
      rethrowServiceError(error, this.logger, `ProfileService.updateExperience userId=${userId} itemId=${itemId}`, "Could not update the experience entry");
    }
  }

  async removeExperience(userId: string, itemId: string): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is removing experience ${itemId}`);
      return await this.mutateList<ExperienceItem>(userId, "experience", (items) => this.dropItem(items, itemId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.removeExperience userId=${userId} itemId=${itemId}`, "Could not remove the experience entry");
    }
  }

  async addSkill(userId: string, body: SkillItemReqDto): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is adding a skill: ${JSON.stringify(redactSecrets(body))}`);
      return await this.mutateList<SkillItem>(userId, "skills", (items) => {
        const name = body.name.trim();
        if (items.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
          throw new HttpException("That skill is already on your profile", HttpStatus.CONFLICT);
        }
        items.push(UserMapper.toSkillItem(name));
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.addSkill userId=${userId}`, "Could not add the skill");
    }
  }

  async removeSkill(userId: string, itemId: string): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is removing skill ${itemId}`);
      return await this.mutateList<SkillItem>(userId, "skills", (items) => this.dropItem(items, itemId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.removeSkill userId=${userId} itemId=${itemId}`, "Could not remove the skill");
    }
  }

  private async mutateList<T extends ProfileListItem>(
    userId: string,
    field: ProfileListField,
    change: (items: T[]) => void,
  ): Promise<ProfileResDto> {
    try {
      this.logger.debug(`User ${userId} is changing profile ${field}`);
      return await this.withProfile(userId, async (profile, directory) => {
        const items = parseProfileList<T>(profile[field]);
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
        return UserMapper.toProfile(saved, directory);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.mutateList userId=${userId} field=${field}`, "Could not update your profile");
    }
  }

  private async withProfile(
    userId: string,
    work: (profile: UserProfile, directory: CampusDirectory) => Promise<ProfileResDto>,
  ): Promise<ProfileResDto> {
    try {
      this.logger.debug(`Loading profile context for user ${userId}`);
      const namespace = this.tenantContext.getTenantId();
      const user = await this.data.findUserById(namespace, userId);
      if (!user) {
        throw new HttpException("No campus account was found for this login", HttpStatus.NOT_FOUND);
      }
      const directory = await this.data.findDirectoryById(namespace, user.directoryId);
      if (!directory) {
        throw new HttpException("No campus directory row was found for this login", HttpStatus.NOT_FOUND);
      }
      const profile =
        (await this.data.findProfileByUserId(namespace, userId)) ?? (await this.createProfile(namespace, userId, directory));
      return await work(profile, directory);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.withProfile userId=${userId}`, "Could not load your profile");
    }
  }

  private async createProfile(namespace: string, userId: string, directory: CampusDirectory): Promise<UserProfile> {
    try {
      this.logger.debug(`Creating the default profile for user ${userId} on ${namespace}`);
      const handle = await this.reserveHandle(namespace, userId, handleFromEmail(directory.collegeEmail));
      return await this.data.saveProfile(namespace, UserMapper.toDefaultProfile(userId, directory, handle));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.createProfile namespace=${namespace} userId=${userId}`, "Could not create your profile");
    }
  }

  private async reserveHandle(namespace: string, userId: string, raw: string): Promise<string> {
    try {
      this.logger.debug(`Reserving handle ${raw} for user ${userId} on ${namespace}`);
      try {
        return await this.takeHandle(namespace, userId, raw);
      } catch (error) {
        if (!(error instanceof HttpException) || error.getStatus() !== HttpStatus.CONFLICT) {
          throw error;
        }
        const suffix = randomUUID().slice(0, PROFILE_HANDLE_RETRY_SUFFIX_LENGTH);
        return await this.takeHandle(namespace, userId, `${raw.slice(0, PROFILE_HANDLE_RETRY_PREFIX_LENGTH)}_${suffix}`);
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.reserveHandle namespace=${namespace} userId=${userId}`, "Could not reserve a profile handle");
    }
  }

  private async takeHandle(namespace: string, userId: string, raw: string): Promise<string> {
    try {
      this.logger.debug(`Checking handle ${raw} for user ${userId} on ${namespace}`);
      const handle = normalizeHandle(raw);
      if (!PROFILE_HANDLE_PATTERN.test(handle)) {
        throw new HttpException("Handle must be 3 to 40 letters, numbers, or underscores", HttpStatus.BAD_REQUEST);
      }
      const taken = await this.data.findProfileByHandle(namespace, handle);
      if (taken && taken.userId !== userId) {
        throw new HttpException("That handle is already used on this campus", HttpStatus.CONFLICT);
      }
      return handle;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ProfileService.takeHandle namespace=${namespace} userId=${userId}`, "Could not check the profile handle");
    }
  }

  private requireItem<T extends ProfileListItem>(items: T[], itemId: string): T {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) {
      throw new HttpException(USER_MESSAGES.PROFILE_ITEM_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return item;
  }

  private dropItem<T extends ProfileListItem>(items: T[], itemId: string): void {
    const index = items.findIndex((entry) => entry.id === itemId);
    if (index < 0) {
      throw new HttpException(USER_MESSAGES.PROFILE_ITEM_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    items.splice(index, 1);
  }
}
