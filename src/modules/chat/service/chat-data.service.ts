import { Injectable, Logger } from "@nestjs/common";
import { DbClientService } from "src/core/database/db-client.service";
import { rethrowServiceError } from "src/core/common/http/service-error";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { ChatRepository } from "../repository/chat.repository";
import { ChatThread } from "../entity/chat-thread.model";
import { ChatParticipant } from "../entity/chat-participant.model";
import { ChatMessage } from "../entity/chat-message.model";
import type { ChatTransaction } from "../types/chat.types";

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

  async transaction<T>(namespace: string, work: (tx: ChatTransaction) => Promise<T>): Promise<T> {
    try {
      this.logger.debug(`Starting chat transaction in namespace ${namespace}`);
      const manager = await this.dbClient.getEntityManager(namespace);
      return await manager.transaction((txManager) => work(this.toTransaction(new ChatRepository(txManager))));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatDataService.transaction namespace=${namespace}`, "Could not save the conversation");
    }
  }

  private toTransaction(repo: ChatRepository): ChatTransaction {
    return {
      saveThread: (thread) => repo.saveThread(thread),
      saveParticipants: (participants) => repo.saveParticipants(participants),
      saveMessage: (message) => repo.saveMessage(message),
      findRemovedParticipantUserIds: (threadId, userIds) => repo.findRemovedParticipantUserIds(threadId, userIds),
      restoreParticipants: (threadId, userIds, actorId) => repo.restoreParticipants(threadId, userIds, actorId),
      softDeleteParticipant: (threadId, userId, actorId) => repo.softDeleteParticipant(threadId, userId, actorId),
    };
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

  async findActiveThreadsPageForUser(
    namespace: string,
    userId: string,
    window: PageWindow,
    excludedUserIds?: string[],
  ): Promise<[ChatThread[], number]> {
    try {
      this.logger.debug(
        `Loading chat threads for user ${userId} in namespace ${namespace} skip=${window.skip} take=${window.take}`,
      );
      return await (await this.repo(namespace)).findActiveThreadsPageForUser(userId, window, excludedUserIds);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.findActiveThreadsPageForUser userId=${userId} namespace=${namespace}`,
        "Could not load your conversations",
      );
    }
  }

  async findMessagesPageForThread(
    namespace: string,
    threadId: string,
    window: PageWindow,
    excludedSenderIds?: string[],
  ): Promise<[ChatMessage[], number]> {
    try {
      this.logger.debug(
        `Loading messages for thread ${threadId} in namespace ${namespace} skip=${window.skip} take=${window.take}`,
      );
      return await (await this.repo(namespace)).findMessagesPageForThread(threadId, window, excludedSenderIds);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.findMessagesPageForThread threadId=${threadId} namespace=${namespace}`,
        "Could not load the messages",
      );
    }
  }

  async findMessageById(namespace: string, messageId: string): Promise<ChatMessage | null> {
    try {
      this.logger.debug(`Loading chat message ${messageId} in namespace ${namespace}`);
      return await (await this.repo(namespace)).findMessageById(messageId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.findMessageById messageId=${messageId} namespace=${namespace}`,
        "Could not load the message",
      );
    }
  }

  async softDeleteMessage(namespace: string, messageId: string, actorId: string): Promise<void> {
    try {
      this.logger.debug(`Soft deleting chat message ${messageId} by ${actorId} in namespace ${namespace}`);
      await (await this.repo(namespace)).softDeleteMessage(messageId, actorId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatDataService.softDeleteMessage messageId=${messageId} namespace=${namespace}`,
        "Could not delete the message",
      );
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
}
