import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer, { Transporter } from "nodemailer";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  MAIL_DEFAULT_FROM,
  MAIL_SENDER_NAME,
  SMTP_CONFIG_KEYS,
  SMTP_DEFAULT_PORT,
  SMTP_SECURE_ENABLED,
} from "./constants/mail.constants";
import { buildOtpMail } from "./helpers/otp-mail.helper";

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private readonly config: ConfigService) {}

  /** Sends the code when SMTP is configured. Returns false when mail is not set up. */
  async sendOtp(to: string, otp: string): Promise<boolean> {
    try {
      this.logger.debug(`Sending a verification code email to=${to}`);
      const host = this.config.get<string>(SMTP_CONFIG_KEYS.HOST)?.trim();
      if (!host) {
        this.logger.debug(`SMTP_HOST is not set; skipping email delivery to=${to}`);
        return false;
      }
      const user = this.smtpUser();
      const from =
        this.config.get<string>(SMTP_CONFIG_KEYS.FROM)?.trim() ||
        (user ? `${MAIL_SENDER_NAME} <${user}>` : MAIL_DEFAULT_FROM);
      const content = buildOtpMail(otp);

      const info = await this.client(host).sendMail({
        from,
        to,
        subject: content.subject,
        text: content.text,
        html: content.html,
      });
      this.logger.log(`OTP email sent successfully to ${to} (${info.messageId})`);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `MailService.sendOtp to=${to}`, "Could not send the verification email");
    }
  }

  private smtpUser(): string | undefined {
    return (this.config.get<string>(SMTP_CONFIG_KEYS.USER) || this.config.get<string>(SMTP_CONFIG_KEYS.USERNAME))?.trim();
  }

  private client(host: string): Transporter {
    const user = this.smtpUser();
    const pass = (this.config.get<string>(SMTP_CONFIG_KEYS.PASS) || this.config.get<string>(SMTP_CONFIG_KEYS.PASSWORD))?.trim();

    return nodemailer.createTransport({
      host,
      port: parseInt(this.config.get<string>(SMTP_CONFIG_KEYS.PORT) || SMTP_DEFAULT_PORT, 10),
      secure: this.config.get<string>(SMTP_CONFIG_KEYS.SECURE) === SMTP_SECURE_ENABLED,
      auth: user && pass ? { user, pass } : undefined,
    });
  }
}
