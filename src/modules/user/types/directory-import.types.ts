import { DirectoryRole } from "../entity/enums/directory-role.enum";

export interface DirectoryCsvRow {
  rowNumber: number;
  usn: string;
  fullName: string;
  collegeEmail: string;
  personalEmail: string | null;
  personalEmailProvided: boolean;
  mobile: string | null;
  mobileProvided: boolean;
  parentPhone: string | null;
  parentPhoneProvided: boolean;
  password: string | null;
  department: string | null;
  batch: string | null;
  program: string | null;
  isHostelite: boolean;
  role: DirectoryRole;
}

export interface DirectoryCsvError {
  row: number;
  message: string;
}

export interface ParsedDirectoryCsv {
  rows: DirectoryCsvRow[];
  errors: DirectoryCsvError[];
}

export type DirectoryColumn = keyof Omit<DirectoryCsvRow, "rowNumber">;

export type DirectoryReadableColumn = keyof Omit<
  DirectoryCsvRow,
  "rowNumber" | "personalEmailProvided" | "mobileProvided" | "parentPhoneProvided"
>;

export interface DirectoryRowFlags {
  personalEmailProvided: boolean;
  mobileProvided: boolean;
  parentPhoneProvided: boolean;
  passwordProvided: boolean;
  emailDomain: string;
}
