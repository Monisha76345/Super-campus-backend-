import { Injectable, Logger } from "@nestjs/common";
import { DbClientService } from "src/core/database/db-client.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { ChatRepository } from "../repository/chat.repository";
import { ChatThread } from "../entity/chat-thread.model";
import { ChatParticipant } from "../entity/chat-participant.model";
import { ChatMessage } from "../entity/chat-message.model";
import { ChatDirectoryProfileMap, ChatDirectoryUser } from "../types/chat.types";

@Injectable()
export class ChatDataService {
  private readonly logger = new Logger(ChatDataService.name);

  constructor(private readonly dbClient: DbClientService) {}

  private async repo(namespace: string): Promise<ChatRepository> {
    try {
      this.logger.debug(`Opening chat repository for namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return new ChatRepository(manager);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.repo namespace=${namespace}`, "Could not connect to the campus chat");
    }
  }

  async saveThread(namespace: string, row: ChatThread): Promise<ChatThread> {
    try {
      this.logger.debug(`Saving chat thread ${row.id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveThread(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.saveThread threadId=${row.id} namespace=${namespace}`, "Could not save the conversation");
    }
  }

  async findThreadById(namespace: string, id: string): Promise<ChatThread | null> {
    try {
      this.logger.debug(`Loading chat thread ${id} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findThreadById(id);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.findThreadById threadId=${id} namespace=${namespace}`, "Could not load the conversation");
    }
  }

  async findDirectThreadBetween(namespace: string, userA: string, userB: string): Promise<ChatThread | null> {
    try {
      this.logger.debug(`Looking up direct chat between ${userA} and ${userB} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findDirectThreadBetween(userA, userB);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.findDirectThreadBetween userA=${userA} userB=${userB} namespace=${namespace}`,
        "Could not load the conversation",
      );
    }
  }

  async saveParticipants(namespace: string, rows: ChatParticipant[]): Promise<ChatParticipant[]> {
    try {
      this.logger.debug(`Saving ${rows.length} chat participant(s) in namespace ${namespace}`);
      return await (await this.repo(namespace)).saveParticipants(rows);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.saveParticipants count=${rows.length} namespace=${namespace}`, "Could not save the conversation members");
    }
  }

  async saveMessage(namespace: string, row: ChatMessage): Promise<ChatMessage> {
    try {
      this.logger.debug(`Saving chat message ${row.id} in thread ${row.threadId} namespace ${namespace}`);
      return await (await this.repo(namespace)).saveMessage(row);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.saveMessage messageId=${row.id} namespace=${namespace}`, "Could not send the message");
    }
  }

  async findThreadsForUser(namespace: string, userId: string): Promise<ChatThread[]> {
    try {
      this.logger.debug(`Loading chat threads for user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findThreadsForUser(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.findThreadsForUser userId=${userId} namespace=${namespace}`, "Could not load your conversations");
    }
  }

  async findMessagesForThread(namespace: string, threadId: string): Promise<ChatMessage[]> {
    try {
      this.logger.debug(`Loading messages for thread ${threadId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findMessagesForThread(threadId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.findMessagesForThread threadId=${threadId} namespace=${namespace}`, "Could not load the messages");
    }
  }

  async markParticipantRead(namespace: string, threadId: string, userId: string): Promise<void> {
    try {
      this.logger.debug(`Marking thread ${threadId} read for user ${userId} in namespace ${namespace}`);
      await (await this.repo(namespace)).markParticipantRead(threadId, userId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.markParticipantRead threadId=${threadId} userId=${userId} namespace=${namespace}`,
        "Could not mark the conversation as read",
      );
    }
  }

  async getParticipants(namespace: string, threadId: string): Promise<ChatParticipant[]> {
    try {
      this.logger.debug(`Loading participants of thread ${threadId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).getParticipants(threadId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.getParticipants threadId=${threadId} namespace=${namespace}`, "Could not load the conversation members");
    }
  }

  async removeParticipant(namespace: string, threadId: string, userId: string): Promise<void> {
    try {
      this.logger.debug(`Removing user ${userId} from thread ${threadId} in namespace ${namespace}`);
      await (await this.repo(namespace)).removeParticipant(threadId, userId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.removeParticipant threadId=${threadId} userId=${userId} namespace=${namespace}`,
        "Could not remove the group member",
      );
    }
  }

  async findDirectoryUserById(namespace: string, userId: string): Promise<ChatDirectoryUser | null> {
    try {
      this.logger.debug(`Loading directory user ${userId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findDirectoryUserById(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.findDirectoryUserById userId=${userId} namespace=${namespace}`, "Could not load the campus member");
    }
  }

  async findDirectoryUsersByUserIds(namespace: string, userIds: string[]): Promise<ChatDirectoryProfileMap> {
    try {
      this.logger.debug(`Loading ${userIds.length} directory user(s) in namespace ${namespace}`);
      return await (await this.repo(namespace)).findDirectoryUsersByUserIds(userIds);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.findDirectoryUsersByUserIds count=${userIds.length} namespace=${namespace}`,
        "Could not load the campus members",
      );
    }
  }

  async searchDirectoryUsers(namespace: string, query: string, excludeUserId: string): Promise<ChatDirectoryUser[]> {
    try {
      this.logger.debug(`Searching directory for "${query}" excluding user ${excludeUserId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).searchDirectoryUsers(query, excludeUserId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.searchDirectoryUsers excludeUserId=${excludeUserId} namespace=${namespace}`,
        "Could not search campus members",
      );
    }
  }
}
