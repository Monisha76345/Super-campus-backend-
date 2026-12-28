import { SmsProvider } from "../entity/enums/sms-provider.enum";

export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  provider: SmsProvider;
  text: string;
  recipient: string;
}

export interface ExitAlertParams {
  parentPhone: string;
  studentName: string;
  usn?: string | null;
  destination: string;
  exitTime: Date;
  expectedReturnTime: Date;
  campusName?: string;
}

export interface EntryAlertParams {
  parentPhone: string;
  studentName: string;
  usn?: string | null;
  entryTime: Date;
  isOverdue: boolean;
  campusName?: string;
}

export interface OutpassStudentProfile {
  fullName: string;
  usn: string | null;
  isHostelite: boolean;
  parentPhone: string | null;
}

export interface GateScanOutcome {
  smsSent: boolean;
  messageText: string;
}
