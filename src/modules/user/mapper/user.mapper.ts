import { randomUUID } from "crypto";
import { toMobileRole } from "src/core/auth/utils/mobile-role";
import {
  DEFAULT_PROFILE_DEPARTMENT,
  DEFAULT_PROFILE_ROLE,
  DEFAULT_PROFILE_SCHOOL,
  DEFAULT_PROFILE_SKILL,
  DEFAULT_RESPONSE_ROLE,
  DEFAULT_THEME,
  DEGREE_PROGRAM_YEARS,
} from "../constants/user.constants";
import { EducationItemReqDto } from "../dto/request/education-item.req.dto";
import { ExperienceItemReqDto } from "../dto/request/experience-item.req.dto";
import { CampusDirectory } from "../entity/campus-directory.model";
import { DirectoryRole } from "../entity/enums/directory-role.enum";
import { DirectoryStatus } from "../entity/enums/directory-status.enum";
import { ImportBatchStatus } from "../entity/enums/import-batch-status.enum";
import { ProfileVisibility } from "../entity/enums/profile-visibility.enum";
import { ResidencyStatus } from "../entity/enums/residency-status.enum";
import { GlobalLogin } from "../entity/global-login.model";
import { ImportBatch } from "../entity/import-batch.model";
import { UserProfile } from "../entity/profile.model";
import { EducationItem, ExperienceItem, SkillItem } from "../entity/profile-items";
import { UserAccount } from "../entity/user.model";
import { DirectoryResDto } from "../dto/response/directory.res.dto";
import { ImportBatchResDto, ImportRowErrorResDto } from "../dto/response/import-batch.res.dto";
import { ProfileResDto } from "../dto/response/profile.res.dto";
import { parseProfileList, splitFullName, yearFromBatch } from "../helpers/profile.helper";
import type { DirectoryCsvRow } from "../types/directory-import.types";
import type { DirectoryPersonSummary, UserDirectoryProfile } from "../types/user-directory.types";
import type { SessionAccount } from "../types/user.types";

export class UserMapper {
  static toDirectory(row: CampusDirectory): DirectoryResDto {
    return {
      usn: row.usn,
      fullName: row.fullName,
      collegeEmail: row.collegeEmail,
      mobile: row.mobile ?? null,
      parentPhone: row.parentPhone ?? null,
      role: row.role,
      isHostelite: row.isHostelite,
      status: row.status,
    };
  }

  static toImportBatch(batch: ImportBatch, errors: ImportRowErrorResDto[]): ImportBatchResDto {
    return {
      id: batch.id,
      fileName: batch.fileName,
      status: batch.status,
      totalRows: batch.totalRows,
      createdCount: batch.createdCount,
      updatedCount: batch.updatedCount,
      skippedCount: batch.skippedCount,
      errorCount: batch.errorCount,
      errors,
    };
  }

  static toSession(tenantId: string, directory: CampusDirectory, user: UserAccount): SessionAccount {
    return {
      id: user.id,
      email: user.loginId,
      fullName: directory.fullName,
      role: directory.role,
      mobileRole: toMobileRole(directory.role),
      tenantId,
      hostelite: directory.role === DirectoryRole.STUDENT && directory.isHostelite,
      changePasswordRequired: user.changePasswordRequired,
      theme: user.theme || DEFAULT_THEME,
    };
  }

  static toNewImportBatch(actorId: string, fileName: string, totalRows: number, errorCount: number): ImportBatch {
    const batch = new ImportBatch();
    batch.id = randomUUID();
    batch.fileName = fileName;
    batch.uploadedBy = actorId;
    batch.createdBy = actorId;
    batch.status = ImportBatchStatus.PROCESSING;
    batch.totalRows = totalRows;
    batch.createdCount = 0;
    batch.updatedCount = 0;
    batch.skippedCount = 0;
    batch.errorCount = errorCount;
    batch.errorDetails = null;
    return batch;
  }

  static toNewDirectory(actorId: string, row: DirectoryCsvRow): CampusDirectory {
    const directory = new CampusDirectory();
    directory.id = randomUUID();
    directory.usn = row.usn;
    directory.fullName = row.fullName;
    directory.collegeEmail = row.collegeEmail;
    directory.personalEmail = row.personalEmail;
    directory.department = row.department;
    directory.batch = row.batch;
    directory.program = row.program;
    directory.role = row.role;
    directory.mobile = row.mobile;
    directory.parentPhone = row.role === DirectoryRole.STUDENT ? row.parentPhone : null;
    directory.isHostelite = row.role === DirectoryRole.STUDENT ? row.isHostelite : false;
    directory.status = row.role === DirectoryRole.ALUMNI ? DirectoryStatus.PENDING : DirectoryStatus.ACTIVE;
    directory.userId = null;
    directory.createdBy = actorId;
    return directory;
  }

  static applyDirectoryRow(existing: CampusDirectory, row: DirectoryCsvRow, actorId: string): void {
    const becomingAlumni = existing.role !== DirectoryRole.ALUMNI && row.role === DirectoryRole.ALUMNI;
    existing.fullName = row.fullName;
    existing.collegeEmail = row.collegeEmail;
    if (row.personalEmailProvided) {
      existing.personalEmail = row.personalEmail;
    }
    if (row.mobileProvided) {
      existing.mobile = row.mobile;
    }
    if (row.parentPhoneProvided) {
      existing.parentPhone = row.role === DirectoryRole.STUDENT ? row.parentPhone : null;
    }
    existing.department = row.department;
    existing.batch = row.batch;
    existing.program = row.program;
    existing.role = row.role;
    existing.isHostelite = row.role === DirectoryRole.STUDENT ? row.isHostelite : false;
    if (becomingAlumni) {
      existing.status = DirectoryStatus.PENDING;
      existing.isHostelite = false;
      if (!row.mobileProvided) {
        existing.mobile = null;
      }
      if (!row.parentPhoneProvided) {
        existing.parentPhone = null;
      }
    }
    existing.updatedBy = actorId;
  }

  static toNewUserAccount(directoryId: string, createdBy?: string): UserAccount {
    const user = new UserAccount();
    user.id = randomUUID();
    user.directoryId = directoryId;
    user.appleSub = null;
    user.createdBy = createdBy ?? user.id;
    return user;
  }

  static toGlobalLogin(loginId: string, tenantId: string, directoryId: string): GlobalLogin {
    const created = new GlobalLogin();
    created.id = randomUUID();
    created.loginId = loginId;
    created.tenantId = tenantId;
    created.directoryId = directoryId;
    return created;
  }

  static toEducationItem(body: EducationItemReqDto): EducationItem {
    return {
      id: randomUUID(),
      school: body.school.trim(),
      degree: body.degree.trim(),
      startDate: body.startDate ?? null,
      endDate: body.endDate ?? null,
      visibility: body.visibility ?? ProfileVisibility.CAMPUS,
    };
  }

  static toExperienceItem(body: ExperienceItemReqDto): ExperienceItem {
    const current = Boolean(body.current);
    return {
      id: randomUUID(),
      employer: body.employer.trim(),
      title: body.title.trim(),
      startDate: body.startDate ?? null,
      endDate: current ? null : body.endDate ?? null,
      current,
      visibility: body.visibility ?? ProfileVisibility.CAMPUS,
    };
  }

  static toSkillItem(name: string): SkillItem {
    return { id: randomUUID(), name };
  }

  static toDefaultProfile(userId: string, directory: CampusDirectory, handle: string): UserProfile {
    const { first: firstName, rest } = splitFullName(directory.fullName);
    const profile = new UserProfile();
    profile.id = randomUUID();
    profile.userId = userId;
    profile.firstName = firstName || null;
    profile.lastName = rest.join(" ") || null;
    profile.handle = handle;
    profile.graduationYear = yearFromBatch(directory.batch);
    profile.visibility = ProfileVisibility.CAMPUS;
    profile.residency = directory.isHostelite ? ResidencyStatus.HOSTEL_RESIDENT : ResidencyStatus.NOT_SET;
    profile.bio = `${directory.role || DEFAULT_PROFILE_ROLE} · ${directory.department || DEFAULT_PROFILE_DEPARTMENT} (USN: ${directory.usn || "N/A"})`;
    profile.photoDocumentId = null;
    profile.photoKey = null;
    profile.education = directory.department
      ? [
          {
            id: randomUUID(),
            school: DEFAULT_PROFILE_SCHOOL,
            degree: `B.E. in ${directory.department}`,
            startDate: directory.batch ? `${Number(directory.batch) - DEGREE_PROGRAM_YEARS}-08-01` : null,
            endDate: directory.batch ? `${directory.batch}-06-30` : null,
            visibility: ProfileVisibility.CAMPUS,
          },
        ]
      : [];
    profile.experience = [];
    profile.skills = [
      UserMapper.toSkillItem(directory.department || DEFAULT_PROFILE_DEPARTMENT),
      UserMapper.toSkillItem(DEFAULT_PROFILE_SKILL),
    ];
    profile.createdBy = userId;
    profile.updatedBy = userId;
    return profile;
  }

  static toProfile(profile: UserProfile, directory: CampusDirectory): ProfileResDto {
    const { first, rest } = splitFullName(directory.fullName);
    const firstName = profile.firstName || first || null;
    const lastName = profile.lastName || (rest.length ? rest.join(" ") : null);
    const graduationYear = profile.graduationYear || yearFromBatch(directory.batch);
    const bio = profile.bio || `${directory.role || DEFAULT_RESPONSE_ROLE} · ${directory.department || DEFAULT_PROFILE_DEPARTMENT}`;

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
      education: parseProfileList<EducationItem>(profile.education),
      experience: parseProfileList<ExperienceItem>(profile.experience),
      skills: parseProfileList<SkillItem>(profile.skills),
    };
  }

  static toDirectoryPerson(row: CampusDirectory): DirectoryPersonSummary {
    return {
      directoryId: row.id,
      userId: row.userId ?? null,
      usn: row.usn,
      fullName: row.fullName,
      collegeEmail: row.collegeEmail,
      personalEmail: row.personalEmail ?? null,
      role: row.role,
      status: row.status,
      department: row.department ?? null,
      batch: row.batch ?? null,
      program: row.program ?? null,
    };
  }

  static toUserDirectoryProfile(
    user: UserAccount,
    directory: CampusDirectory | null,
    photoKey: string | null,
  ): UserDirectoryProfile {
    return {
      userId: user.id,
      loginId: user.loginId,
      accountStatus: user.status,
      directory: directory ? UserMapper.toDirectoryPerson(directory) : null,
      photoKey: photoKey || null,
    };
  }
}
