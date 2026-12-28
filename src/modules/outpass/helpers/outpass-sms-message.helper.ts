import { DEFAULT_SMS_CAMPUS_NAME, SMS_MONTH_NAMES } from "../constants/outpass.constants";
import { EntryAlertParams, ExitAlertParams } from "../types/outpass.types";

export function formatSmsTime(date: Date): string {
  const value = new Date(date);
  const hours = String(value.getHours()).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  const day = value.getDate();
  const month = SMS_MONTH_NAMES[value.getMonth()];
  return `${day} ${month}, ${hours}:${minutes}`;
}

function formatStudentLabel(studentName: string, usn?: string | null): string {
  return `${studentName}${usn ? ` (${usn})` : ""}`;
}

export function buildExitSmsMessage(params: ExitAlertParams): string {
  const formattedExit = formatSmsTime(params.exitTime);
  const formattedReturn = formatSmsTime(params.expectedReturnTime);
  const campus = params.campusName || DEFAULT_SMS_CAMPUS_NAME;

  return (
    `Dear Parent, your ward ${formatStudentLabel(params.studentName, params.usn)} ` +
    `has checked OUT of ${campus} Hostel at ${formattedExit}. ` +
    `Destination: ${params.destination}. Expected Return: ${formattedReturn}. - ${campus} Hostel Admin`
  );
}

export function buildEntrySmsMessage(params: EntryAlertParams): string {
  const formattedEntry = formatSmsTime(params.entryTime);
  const campus = params.campusName || DEFAULT_SMS_CAMPUS_NAME;
  const student = formatStudentLabel(params.studentName, params.usn);

  return params.isOverdue
    ? `ALERT: Your ward ${student} ` +
        `has returned LATE to ${campus} Hostel at ${formattedEntry} (Past curfew). - ${campus} Hostel Admin`
    : `Dear Parent, your ward ${student} ` +
        `has safely checked back IN to ${campus} Hostel at ${formattedEntry}. - ${campus} Hostel Admin`;
}
