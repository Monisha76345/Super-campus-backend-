import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  DEFAULT_MOBILE_ONE_SENDER_ID,
  DEFAULT_MOBILE_ONE_SMS_URL,
  FAST2SMS_API_URL,
  FAST2SMS_LANGUAGE,
  FAST2SMS_ROUTE,
  FAST2SMS_SENDER_ID,
  MOBILE_ONE_MESSAGE_ID_PATTERN,
  MOBILE_ONE_SMS_SERVICE_TYPE,
  MOBILE_ONE_SUCCESS_MARKERS,
  SMS_RECIPIENT_DIGITS,
} from "../constants/outpass.constants";
import { SmsProvider } from "../entity/enums/sms-provider.enum";
import { encryptPasswordSha1, generateSmsHashKey } from "../helpers/outpass-sms-hash.helper";
import { buildEntrySmsMessage, buildExitSmsMessage } from "../helpers/outpass-sms-message.helper";
import { EntryAlertParams, ExitAlertParams, SendSmsResult } from "../types/outpass.types";

@Injectable()
export class SmsNotificationService {
  private readonly logger = new Logger(SmsNotificationService.name);

  constructor(private readonly config: ConfigService) {}

  /**
   * Dispatches automated exit SMS to parent when student scans out at hostel gate.
   */
  async sendExitAlert(params: ExitAlertParams): Promise<SendSmsResult> {
    try {
      this.logger.debug(`Sending exit SMS alert for student ${params.studentName} (usn=${params.usn ?? "none"})`);
      return await this.dispatchSms(params.parentPhone, buildExitSmsMessage(params));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SmsNotificationService.sendExitAlert usn=${params.usn ?? "none"}`,
        "Could not send the exit SMS to the parent",
      );
    }
  }

  /**
   * Dispatches automated entry SMS to parent when student scans back into hostel.
   */
  async sendEntryAlert(params: EntryAlertParams): Promise<SendSmsResult> {
    try {
      this.logger.debug(
        `Sending entry SMS alert for student ${params.studentName} (usn=${params.usn ?? "none"}, overdue=${params.isOverdue})`,
      );
      return await this.dispatchSms(params.parentPhone, buildEntrySmsMessage(params));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `SmsNotificationService.sendEntryAlert usn=${params.usn ?? "none"}`,
        "Could not send the entry SMS to the parent",
      );
    }
  }

  /**
   * Dispatches SMS via configured provider (Karnataka MobileOne from CAS, Fast2SMS, or Console Logger).
   */
  private async dispatchSms(phoneNumber: string, text: string): Promise<SendSmsResult> {
    try {
      this.logger.debug("Dispatching parent SMS through the configured provider");
      const cleanedNumber = phoneNumber.replace(/\s+/g, "").trim();
      const digitsOnly = cleanedNumber.replace(/\D/g, "");
      const recipient10 = digitsOnly.length > SMS_RECIPIENT_DIGITS ? digitsOnly.slice(-SMS_RECIPIENT_DIGITS) : digitsOnly;

      // Visual formatting box in server logs
      this.logger.log(
        `\n================= [PARENT SMS DISPATCH INITIATED] =================\n` +
        `RECIPIENT (PARENT PHONE) : ${cleanedNumber} (10-digit: ${recipient10})\n` +
        `MESSAGE                  : ${text}\n` +
        `==================================================================\n`
      );

      // 1. Karnataka MobileOne SMS Gateway (from CAS project)
      const mobileOneUrl = this.config.get<string>("SMS_API_URL") || DEFAULT_MOBILE_ONE_SMS_URL;
      const username = this.config.get<string>("SMS_USERNAME");
      const password = this.config.get<string>("SMS_PASSWORD");
      const secureKey = this.config.get<string>("SMS_SECURE_KEY");
      const senderId = this.config.get<string>("SMS_SENDER_ID") || DEFAULT_MOBILE_ONE_SENDER_ID;

      if (username && password && secureKey && recipient10.length === SMS_RECIPIENT_DIGITS) {
        try {
          const encryptedPassword = encryptPasswordSha1(password);
          const hashKey = generateSmsHashKey(username, senderId, text, secureKey);

          const form = new URLSearchParams();
          form.append("mobileno", recipient10);
          form.append("senderid", senderId);
          form.append("content", text);
          form.append("smsservicetype", MOBILE_ONE_SMS_SERVICE_TYPE);
          form.append("username", username);
          form.append("password", encryptedPassword);
          form.append("key", hashKey);
          form.append("templateid", "");

          const started = Date.now();
          const res = await fetch(mobileOneUrl, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: form.toString(),
          });
          const rawResponse = await res.text();
          const duration = Date.now() - started;
          this.logger.log(`[MobileOne Gateway] Response in ${duration}ms: ${rawResponse}`);

          const isSuccess = MOBILE_ONE_SUCCESS_MARKERS.some((marker) => rawResponse.includes(marker));
          const msgIdMatch = rawResponse.match(MOBILE_ONE_MESSAGE_ID_PATTERN);

          if (isSuccess) {
            this.logger.log(`[MobileOne Gateway] SUCCESS! Message ID: ${msgIdMatch?.[1] || "Delivered"}`);
            return {
              success: true,
              provider: SmsProvider.MOBILE_ONE,
              messageId: msgIdMatch?.[1],
              text,
              recipient: recipient10,
            };
          } else {
            this.logger.warn(`[MobileOne Gateway] Returned non-success code: ${rawResponse}`);
          }
        } catch (err: unknown) {
          this.logger.error(`[MobileOne Gateway] Dispatch error, falling back to the next provider: ${(err as Error).message}`);
        }
      }

      // 2. Fast2SMS Provider (if FAST2SMS_API_KEY is configured)
      const fast2smsKey = this.config.get<string>("FAST2SMS_API_KEY");
      if (fast2smsKey && recipient10.length === SMS_RECIPIENT_DIGITS) {
        try {
          const response = await fetch(FAST2SMS_API_URL, {
            method: "POST",
            headers: {
              authorization: fast2smsKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              route: FAST2SMS_ROUTE,
              sender_id: FAST2SMS_SENDER_ID,
              message: text,
              language: FAST2SMS_LANGUAGE,
              flash: 0,
              numbers: recipient10,
            }),
          });
          const data = await response.json();
          this.logger.log(`Fast2SMS HTTP Response: ${JSON.stringify(data)}`);
          return {
            success: true,
            provider: SmsProvider.FAST2SMS,
            text,
            recipient: recipient10,
          };
        } catch (err: unknown) {
          this.logger.error(`Fast2SMS dispatch error, falling back to the console logger: ${(err as Error).message}`);
        }
      }

      // 3. Fallback Development Simulator
      return {
        success: true,
        provider: SmsProvider.CONSOLE_LOGGER,
        text,
        recipient: cleanedNumber,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, "SmsNotificationService.dispatchSms", "Could not send the SMS to the parent");
    }
  }
}
