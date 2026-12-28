import { CampusDirectory } from "../entity/campus-directory.model";
import type { DirectoryCsvRow } from "../types/directory-import.types";

export function isDirectoryUnchanged(existing: CampusDirectory, row: DirectoryCsvRow): boolean {
  const personalSame = row.personalEmailProvided ? (existing.personalEmail ?? null) === row.personalEmail : true;
  const mobileSame = row.mobileProvided ? (existing.mobile ?? null) === row.mobile : true;
  const parentPhoneSame = row.parentPhoneProvided
    ? (existing.parentPhone ?? null) === row.parentPhone
    : true;
  return (
    existing.fullName === row.fullName &&
    existing.collegeEmail === row.collegeEmail &&
    personalSame &&
    mobileSame &&
    parentPhoneSame &&
    (existing.department ?? null) === row.department &&
    (existing.batch ?? null) === row.batch &&
    (existing.program ?? null) === row.program &&
    existing.role === row.role &&
    Boolean(existing.isHostelite) === row.isHostelite
  );
}

export function hasFileExtension(fileName: string, extensions: readonly string[]): boolean {
  return extensions.some((extension) => fileName.endsWith(extension));
}
