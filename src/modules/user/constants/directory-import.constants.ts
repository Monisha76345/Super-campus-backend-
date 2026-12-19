import type { DirectoryColumn } from "../types/directory-import.types";

export const DIRECTORY_HEADER_MAP: Record<string, DirectoryColumn> = {
  usn: "usn",
  roll: "usn",
  rollnumber: "usn",
  fullname: "fullName",
  name: "fullName",
  collegeemail: "collegeEmail",
  email: "collegeEmail",
  personalemail: "personalEmail",
  mobile: "mobile",
  mobilenumber: "mobile",
  phone: "mobile",
  parentphone: "parentPhone",
  parentmobile: "parentPhone",
  guardianphone: "parentPhone",
  guardianmobile: "parentPhone",
  password: "password",
  department: "department",
  batch: "batch",
  program: "program",
  hostelite: "isHostelite",
  ishostelite: "isHostelite",
  role: "role",
};

export const DIRECTORY_REQUIRED_COLUMNS = ["usn", "fullName", "collegeEmail", "role"] as const;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const HOSTELITE_YES_VALUES = ["yes", "true", "1", "y"];
export const HOSTELITE_NO_VALUES = ["no", "false", "0", "n"];
export const SUPER_ADMIN_ROLE_ALIASES = ["ADMIN", "SUPER_ADMIN", "SUPERADMIN"];

/** Headers-only CSV fallback (no sample data). Prefer the Excel template for yellow headers. */
export const DIRECTORY_CSV_TEMPLATE_FILENAME = "campus-directory-template.csv";

export const DIRECTORY_TEMPLATE_HEADERS =
  "usn,fullName,collegeEmail,password,department,batch,program,hostelite,role,mobile,parentPhone";

export const DEFAULT_IMPORT_FILE_NAME = "directory.xlsx";
export const EXCEL_FILE_EXTENSIONS = [".xlsx", ".xls"];
export const DIRECTORY_FILE_EXTENSIONS = [".xlsx", ".xls", ".csv", ".txt"];
export const IMPORT_ERROR_DETAILS_LIMIT = 100;

/** Columns on the Directory sheet — same keys as CSV import. */
export const DIRECTORY_EXCEL_COLUMNS = [
  { key: "usn", header: "usn", width: 16 },
  { key: "fullName", header: "fullName", width: 22 },
  { key: "collegeEmail", header: "collegeEmail", width: 32 },
  { key: "password", header: "password", width: 18 },
  { key: "department", header: "department", width: 14 },
  { key: "batch", header: "batch", width: 14 },
  { key: "program", header: "program", width: 12 },
  { key: "hostelite", header: "hostelite", width: 12 },
  { key: "role", header: "role", width: 12 },
  { key: "mobile", header: "mobile", width: 14 },
  { key: "parentPhone", header: "parentPhone", width: 16 },
] as const;

export const DIRECTORY_EXCEL_TEMPLATE_FILENAME = "campus-directory-template.xlsx";
export const DIRECTORY_EXCEL_TEMPLATE_TITLE = "Campus Directory";
export const DIRECTORY_EXCEL_SHEET_NAME = "Directory";
export const DIRECTORY_EXCEL_RULES_SHEET_NAME = "rules";
export const DIRECTORY_EXCEL_CREATOR = "Supercampus";
export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const EXCEL_FONT_NAME = "Calibri";
export const EXCEL_BLACK_ARGB = "FF000000";
export const EXCEL_GREEN_ARGB = "FF92D050";
export const EXCEL_YELLOW_ARGB = "FFFFFF00";
export const EXCEL_TITLE_FONT_SIZE = 14;
export const EXCEL_BODY_FONT_SIZE = 11;
export const EXCEL_TITLE_ROW = 1;
export const EXCEL_HEADER_ROW = 2;
export const EXCEL_TITLE_ROW_HEIGHT = 24;
export const EXCEL_HEADER_ROW_HEIGHT = 28;
export const EXCEL_FIRST_INPUT_ROW = 3;
export const EXCEL_LAST_INPUT_ROW = 52;
