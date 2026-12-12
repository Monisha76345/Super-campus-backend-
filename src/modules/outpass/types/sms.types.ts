export type SendSmsResult = {
  success: boolean;
  messageId?: string;
  provider: "MOBILE_ONE" | "FAST2SMS" | "TWILIO" | "CONSOLE_LOGGER";
  text: string;
  recipient: string;
};

export type SendExitAlertParams = {
  parentPhone: string;
  studentName: string;
  usn?: string | null;
  destination: string;
  exitTime: Date;
  expectedReturnTime: Date;
  campusName?: string;
};

export type SendEntryAlertParams = {
  parentPhone: string;
  studentName: string;
  usn?: string | null;
  entryTime: Date;
  isOverdue: boolean;
  campusName?: string;
};