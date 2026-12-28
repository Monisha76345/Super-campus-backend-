import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { UserService } from "./user.service";

/**
 * Daily job: hard-delete personal account/profile rows soft-deleted more than 30 days ago.
 * Institutional records (outpass, directory, admin history) are intentionally retained.
 */
@Injectable()
export class AccountDeletionPurgeService {
  private readonly logger = new Logger(AccountDeletionPurgeService.name);
  private running = false;

  constructor(private readonly userService: UserService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async handleDailyPurge(): Promise<void> {
    this.logger.debug("Daily account purge triggered");
    if (this.running) {
      this.logger.warn("Account purge already running; skipping");
      return;
    }
    this.running = true;
    try {
      const purged = await this.userService.purgeExpiredDeletedAccounts();
      this.logger.log(`Account purge finished; hard-deleted ${purged} account(s)`);
    } catch (error) {
      // A cron callback has no caller to rethrow to; rethrowing would surface as an unhandled rejection.
      const message = error instanceof Error ? error.message : "unknown";
      this.logger.error(`Account purge failed: ${message}`, error instanceof Error ? error.stack : undefined);
    } finally {
      this.running = false;
    }
  }
}
