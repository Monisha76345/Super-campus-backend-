import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  EXPO_ERROR_BODY_LOG_LENGTH,
  EXPO_PUSH_BATCH_SIZE,
  EXPO_PUSH_ENDPOINT,
} from "../constants/notification.constants";
import { chunkItems, redactPushTokens } from "../helpers/expo-push.helper";
import { ExpoPushMessage } from "../types/notification.types";

@Injectable()
export class ExpoPushService {
  private readonly logger = new Logger(ExpoPushService.name);

  async send(messages: ExpoPushMessage[]): Promise<void> {
    try {
      this.logger.debug(`Sending ${messages.length} Expo push message(s)`);
      if (!messages.length) return;

      const chunks = chunkItems(messages, EXPO_PUSH_BATCH_SIZE);
      for (const chunk of chunks) {
        try {
          const res = await fetch(EXPO_PUSH_ENDPOINT, {
            method: "POST",
            headers: {
              Accept: "application/json",
              "Accept-Encoding": "gzip, deflate",
              "Content-Type": "application/json",
            },
            body: JSON.stringify(chunk),
          });
          const raw = await res.text();
          if (!res.ok) {
            this.logger.warn(
              `Expo push HTTP ${res.status} for ${chunk.length} message(s); continuing with remaining batches: ${redactPushTokens(raw.slice(0, EXPO_ERROR_BODY_LOG_LENGTH))}`,
            );
          } else {
            this.logger.debug(`Expo push accepted ${chunk.length} message(s)`);
          }
        } catch (err: unknown) {
          this.logger.warn(
            `Expo push request failed for ${chunk.length} message(s); push is best-effort so remaining batches still send: ${(err as Error).message}`,
          );
        }
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, `ExpoPushService.send count=${messages.length}`, "Could not send push notifications");
    }
  }
}
