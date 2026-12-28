import ExcelJS from "exceljs";
import { HttpException, HttpStatus } from "@nestjs/common";
import {
  DIRECTORY_EXCEL_COLUMNS,
  DIRECTORY_EXCEL_CREATOR,
  DIRECTORY_EXCEL_RULES_SHEET_NAME,
  DIRECTORY_EXCEL_SHEET_NAME,
  DIRECTORY_EXCEL_TEMPLATE_TITLE,
  EXCEL_BLACK_ARGB,
  EXCEL_BODY_FONT_SIZE,
  EXCEL_FIRST_INPUT_ROW,
  EXCEL_FONT_NAME,
  EXCEL_GREEN_ARGB,
  EXCEL_HEADER_ROW,
  EXCEL_HEADER_ROW_HEIGHT,
  EXCEL_LAST_INPUT_ROW,
  EXCEL_TITLE_FONT_SIZE,
  EXCEL_TITLE_ROW,
  EXCEL_TITLE_ROW_HEIGHT,
  EXCEL_YELLOW_ARGB,
  XLSX_MIME,
} from "../constants/directory-import.constants";
import type { ParsedDirectoryCsv } from "../types/directory-import.types";
import { parseDirectoryTable } from "./directory-csv.helper";

export function directoryExcelMimeType(): string {
  return XLSX_MIME;
}

function blackBorder(): Partial<ExcelJS.Borders> {
  const side: Partial<ExcelJS.Border> = { style: "thin", color: { argb: EXCEL_BLACK_ARGB } };
  return { top: side, left: side, bottom: side, right: side };
}

function solidFill(argb: string): ExcelJS.Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

/**
 * CDRMS-style workbook: green title, yellow headers, empty rows to type into (no sample data).
 */
export async function buildDirectoryExcelTemplate(title = DIRECTORY_EXCEL_TEMPLATE_TITLE): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = DIRECTORY_EXCEL_CREATOR;
  const sheet = workbook.addWorksheet(DIRECTORY_EXCEL_SHEET_NAME);
  const lastCol = DIRECTORY_EXCEL_COLUMNS.length;
  const border = blackBorder();
  const greenFill = solidFill(EXCEL_GREEN_ARGB);
  const yellowFill = solidFill(EXCEL_YELLOW_ARGB);
  const titleFont: Partial<ExcelJS.Font> = {
    name: EXCEL_FONT_NAME,
    size: EXCEL_TITLE_FONT_SIZE,
    bold: true,
    color: { argb: EXCEL_BLACK_ARGB },
  };

  sheet.mergeCells(EXCEL_TITLE_ROW, 1, EXCEL_TITLE_ROW, lastCol);
  const titleCell = sheet.getCell(EXCEL_TITLE_ROW, 1);
  titleCell.value = title;
  titleCell.font = titleFont;
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  titleCell.fill = greenFill;
  sheet.getRow(EXCEL_TITLE_ROW).height = EXCEL_TITLE_ROW_HEIGHT;
  for (let col = 1; col <= lastCol; col += 1) {
    const cell = sheet.getCell(EXCEL_TITLE_ROW, col);
    cell.border = border;
    cell.fill = greenFill;
    cell.font = titleFont;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  DIRECTORY_EXCEL_COLUMNS.forEach((column, index) => {
    const cell = sheet.getCell(EXCEL_HEADER_ROW, index + 1);
    cell.value = column.header;
    cell.font = { name: EXCEL_FONT_NAME, size: EXCEL_BODY_FONT_SIZE, bold: true, color: { argb: EXCEL_BLACK_ARGB } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = border;
    cell.fill = yellowFill;
    sheet.getColumn(index + 1).width = column.width;
  });
  sheet.getRow(EXCEL_HEADER_ROW).height = EXCEL_HEADER_ROW_HEIGHT;

  // Empty typed area (like CDRMS — admin fills manually)
  for (let row = EXCEL_FIRST_INPUT_ROW; row <= EXCEL_LAST_INPUT_ROW; row += 1) {
    for (let col = 1; col <= lastCol; col += 1) {
      const cell = sheet.getCell(row, col);
      cell.border = border;
      cell.font = { name: EXCEL_FONT_NAME, size: EXCEL_BODY_FONT_SIZE };
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function parseDirectoryExcel(buffer: Buffer, emailDomain: string): Promise<ParsedDirectoryCsv> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  } catch {
    throw new HttpException(
      "Could not read that Excel file. Download the template and try again.",
      HttpStatus.BAD_REQUEST,
    );
  }

  const sheet =
    workbook.getWorksheet(DIRECTORY_EXCEL_SHEET_NAME) ||
    workbook.worksheets.find((item) => item.name.toLowerCase() !== DIRECTORY_EXCEL_RULES_SHEET_NAME) ||
    workbook.worksheets[0];

  if (!sheet) {
    throw new HttpException(
      "The workbook has no sheet to read. Download the template and fill it.",
      HttpStatus.BAD_REQUEST,
    );
  }

  const table: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const cells: string[] = [];
    for (let col = 1; col <= DIRECTORY_EXCEL_COLUMNS.length; col += 1) {
      const value = row.getCell(col).value;
      cells.push(cellToString(value));
    }
    // Pad index so rowNumber maps 1:1 with Excel row (CSV parser uses 1-based index+1 from table)
    while (table.length < rowNumber - 1) {
      table.push([]);
    }
    table[rowNumber - 1] = cells;
  });

  return parseDirectoryTable(table, emailDomain);
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value == null) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value).trim();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("result" in value && value.result != null) {
      return String(value.result).trim();
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
  }
  return String(value).trim();
}
