import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { ChatDataService } from "./chat-data.service";
import { ChatThreadType } from "../entity/enums/chat-thread-type.enum";
import { ChatThreadResDto, ParticipantSummaryDto } from "../dto/response/chat-thread.res.dto";
import { ChatMessageResDto } from "../dto/response/chat-message.res.dto";
import { SearchUserResDto } from "../dto/response/search-user.res.dto";
import { UpdateGroupChatReqDto } from "../dto/request/update-group-chat.req.dto";
import { ChatMapper } from "../mapper/chat.mapper";
import { getAttachmentPlaceholderText, resolveMediaType } from "../helpers/chat-format.helper";
import {
  CHAT_ERROR_MESSAGES,
  CHAT_NOTIFICATION_BODY_MAX_LENGTH,
  CHAT_NOTIFICATION_SCREEN,
  DEFAULT_CAMPUS_MEMBER_NAME,
  DEFAULT_GROUP_NAME,
  DEFAULT_GROUP_NOTIFICATION_TITLE,
  DEFAULT_MEMBER_NAME,
  DEFAULT_SENDER_NAME,
  MIN_GROUP_PARTICIPANTS,
  PLACEMENT_OFFICER_ALIASES,
  PLACEMENT_OFFICER_USER_ID,
  THREAD_LAST_MESSAGE_MAX_LENGTH,
} from "../constants/chat.constants";

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly data: ChatDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
  ) {}

  async getThreads(userId: string): Promise<ChatThreadResDto[]> {
    try {
      this.logger.debug(`User ${userId} is listing chat threads`);
      const namespace = this.tenantContext.getTenantId();
      const threads = await this.data.findThreadsForUser(namespace, userId);
      // Direct threads only show up once a message has been sent in them.
      const activeThreads = threads.filter(
        (t) =>
          t.type === ChatThreadType.GROUP ||
          (t.lastMessageText && t.lastMessageText.trim().length > 0),
      );
      if (!activeThreads.length) return [];

      const allUserIds = new Set<string>();
      activeThreads.forEach((t) => {
        t.participants?.forEach((p) => allUserIds.add(p.userId));
      });

      const dirMap = await this.data.findDirectoryUsersByUserIds(namespace, Array.from(allUserIds));

      return activeThreads.map((thread) => {
        if (thread.type === ChatThreadType.GROUP) {
          const groupParticipants = (thread.participants || []).map((p) =>
            ChatMapper.toParticipantSummary(p.userId, dirMap.get(p.userId), DEFAULT_MEMBER_NAME),
          );
          return ChatMapper.toGroupThreadResponse(
            thread,
            thread.name || DEFAULT_GROUP_NAME,
            thread.photoKey || null,
            groupParticipants,
          );
        }

        const otherUserId = thread.participants?.find((p) => p.userId !== userId)?.userId || "";
        const recipient = ChatMapper.toParticipantSummary(otherUserId, dirMap.get(otherUserId), DEFAULT_CAMPUS_MEMBER_NAME);
        return ChatMapper.toDirectThreadListResponse(thread, recipient);
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.getThreads userId=${userId}`, "Could not load your conversations");
    }
  }

  async createGroupChat(
    userId: string,
    name: string,
    memberUserIds: string[],
    photoKey?: string,
  ): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(
        `User ${userId} is creating a group chat with body ${JSON.stringify(redactSecrets({ name, memberUserIds, photoKey }))}`,
      );
      const namespace = this.tenantContext.getTenantId();
      const groupName = (name || "").trim();
      if (!groupName) {
        throw new HttpException(CHAT_ERROR_MESSAGES.groupNameRequired, HttpStatus.BAD_REQUEST);
      }

      const uniqueMembers = Array.from(new Set(memberUserIds.filter((id) => id && id !== userId)));
      if (!uniqueMembers.length) {
        throw new HttpException(CHAT_ERROR_MESSAGES.groupMemberRequired, HttpStatus.BAD_REQUEST);
      }

      const dirMap = await this.data.findDirectoryUsersByUserIds(namespace, [userId, ...uniqueMembers]);
      if (uniqueMembers.some((id) => !dirMap.has(id))) {
        throw new HttpException(CHAT_ERROR_MESSAGES.groupMembersNotFound, HttpStatus.BAD_REQUEST);
      }

      const threadId = randomUUID();
      const thread = ChatMapper.toGroupThreadEntity(threadId, groupName, photoKey || null, userId);
      await this.data.saveThread(namespace, thread);

      const allParticipantIds = [userId, ...uniqueMembers];
      const participants = allParticipantIds.map((participantUserId) =>
        ChatMapper.toParticipantEntity(randomUUID(), threadId, participantUserId, userId),
      );
      await this.data.saveParticipants(namespace, participants);

      const participantDtos = allParticipantIds.map((participantUserId) =>
        ChatMapper.toParticipantSummary(participantUserId, dirMap.get(participantUserId), DEFAULT_MEMBER_NAME),
      );
      return ChatMapper.toGroupThreadResponse(thread, groupName, null, participantDtos);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.createGroupChat userId=${userId}`, "Could not create the group chat");
    }
  }

  async getThreadDetails(userId: string, threadId: string): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(`User ${userId} is loading chat thread ${threadId}`);
      const namespace = this.tenantContext.getTenantId();
      const thread = await this.data.findThreadById(namespace, threadId);
      if (!thread) {
        throw new HttpException(CHAT_ERROR_MESSAGES.threadNotFound, HttpStatus.NOT_FOUND);
      }

      const isMember = thread.participants?.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException(CHAT_ERROR_MESSAGES.notParticipant, HttpStatus.FORBIDDEN);
      }

      const participantUserIds = (thread.participants || []).map((p) => p.userId);
      const dirMap = await this.data.findDirectoryUsersByUserIds(namespace, participantUserIds);

      const participantDtos = participantUserIds.map((participantUserId) =>
        ChatMapper.toParticipantSummary(participantUserId, dirMap.get(participantUserId), DEFAULT_MEMBER_NAME),
      );

      const otherParticipant = participantDtos.find((p) => p.userId !== userId);
      let recipient: ParticipantSummaryDto;
      if (thread.type === ChatThreadType.GROUP) {
        recipient = ChatMapper.toGroupRecipient(
          thread.id,
          thread.name || DEFAULT_GROUP_NAME,
          participantDtos.length,
          thread.photoKey || null,
        );
      } else {
        recipient = otherParticipant || ChatMapper.toParticipantSummary("", undefined, DEFAULT_CAMPUS_MEMBER_NAME);
      }

      return ChatMapper.toThreadDetailResponse(thread, recipient, participantDtos);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.getThreadDetails threadId=${threadId} userId=${userId}`, "Could not load the conversation");
    }
  }

  async updateGroupChat(
    userId: string,
    threadId: string,
    dto: UpdateGroupChatReqDto,
  ): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(
        `User ${userId} is updating group chat ${threadId} with body ${JSON.stringify(redactSecrets(dto))}`,
      );
      const namespace = this.tenantContext.getTenantId();
      const thread = await this.data.findThreadById(namespace, threadId);
      if (!thread) {
        throw new HttpException(CHAT_ERROR_MESSAGES.threadNotFound, HttpStatus.NOT_FOUND);
      }
      if (thread.type !== ChatThreadType.GROUP) {
        throw new HttpException(CHAT_ERROR_MESSAGES.onlyGroupEditable, HttpStatus.BAD_REQUEST);
      }

      const participants = await this.data.getParticipants(namespace, threadId);
      const isMember = participants.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException(CHAT_ERROR_MESSAGES.notParticipant, HttpStatus.FORBIDDEN);
      }

      if (dto.photoKey !== undefined) {
        thread.photoKey = dto.photoKey;
        thread.updatedBy = userId;
        await this.data.saveThread(namespace, thread);
      }

      if (dto.name !== undefined) {
        const cleanName = dto.name.trim();
        if (!cleanName) {
          throw new HttpException(CHAT_ERROR_MESSAGES.groupNameEmpty, HttpStatus.BAD_REQUEST);
        }
        thread.name = cleanName;
        thread.updatedBy = userId;
        await this.data.saveThread(namespace, thread);
      }

      if (dto.addMemberUserIds && dto.addMemberUserIds.length > 0) {
        const existingUserIds = new Set(participants.map((p) => p.userId));
        const toAdd = dto.addMemberUserIds.filter((id) => id && !existingUserIds.has(id));

        if (toAdd.length > 0) {
          const newParticipants = toAdd.map((newUserId) =>
            ChatMapper.toParticipantEntity(randomUUID(), threadId, newUserId, userId),
          );
          await this.data.saveParticipants(namespace, newParticipants);
        }
      }

      if (dto.removeUserId) {
        if (participants.length <= MIN_GROUP_PARTICIPANTS) {
          throw new HttpException(CHAT_ERROR_MESSAGES.groupMinimumParticipants, HttpStatus.BAD_REQUEST);
        }
        await this.data.removeParticipant(namespace, threadId, dto.removeUserId);
      }

      return await this.getThreadDetails(userId, threadId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.updateGroupChat threadId=${threadId} userId=${userId}`, "Could not update the group chat");
    }
  }

  async getMessages(userId: string, threadId: string): Promise<ChatMessageResDto[]> {
    try {
      this.logger.debug(`User ${userId} is loading messages of thread ${threadId}`);
      const namespace = this.tenantContext.getTenantId();
      const participants = await this.data.getParticipants(namespace, threadId);
      const isMember = participants.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException(CHAT_ERROR_MESSAGES.notParticipant, HttpStatus.FORBIDDEN);
      }

      await this.data.markParticipantRead(namespace, threadId, userId);

      const messages = await this.data.findMessagesForThread(namespace, threadId);
      const senderIds = Array.from(new Set(messages.map((m) => m.senderId)));
      const dirMap = await this.data.findDirectoryUsersByUserIds(namespace, senderIds);

      return messages.map((m) => ChatMapper.toMessageResponse(m, dirMap.get(m.senderId), userId));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.getMessages threadId=${threadId} userId=${userId}`, "Could not load the messages");
    }
  }

  async startDirectChat(userId: string, recipientUserId: string): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(
        `User ${userId} is starting a direct chat with body ${JSON.stringify(redactSecrets({ recipientUserId }))}`,
      );
      const namespace = this.tenantContext.getTenantId();
      const targetRecipientId = PLACEMENT_OFFICER_ALIASES.includes(recipientUserId)
        ? PLACEMENT_OFFICER_USER_ID
        : recipientUserId;

      if (userId === targetRecipientId) {
        throw new HttpException(CHAT_ERROR_MESSAGES.cannotChatWithSelf, HttpStatus.BAD_REQUEST);
      }

      const recipientUser = await this.data.findDirectoryUserById(namespace, targetRecipientId);
      if (!recipientUser) {
        throw new HttpException(CHAT_ERROR_MESSAGES.recipientNotFound, HttpStatus.NOT_FOUND);
      }

      let thread = await this.data.findDirectThreadBetween(namespace, userId, targetRecipientId);
      if (!thread) {
        const threadId = randomUUID();
        thread = ChatMapper.toDirectThreadEntity(threadId, userId);
        await this.data.saveThread(namespace, thread);
        await this.data.saveParticipants(namespace, [
          ChatMapper.toParticipantEntity(randomUUID(), threadId, userId, userId),
          ChatMapper.toParticipantEntity(randomUUID(), threadId, targetRecipientId, userId),
        ]);
      }

      const recipient = ChatMapper.toDirectoryRecipient(recipientUserId, recipientUser);
      return ChatMapper.toStartedDirectThreadResponse(thread, recipient);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.startDirectChat recipientUserId=${recipientUserId} userId=${userId}`,
        "Could not start the conversation",
      );
    }
  }

  async sendMessage(userId: string, threadId: string, content: string, mediaUrl?: string, mediaType?: string): Promise<ChatMessageResDto> {
    try {
      this.logger.debug(
        `User ${userId} is sending a message to thread ${threadId} with body ${JSON.stringify(
          redactSecrets({ contentLength: (content || "").length, mediaUrl, mediaType }),
        )}`,
      );
      const namespace = this.tenantContext.getTenantId();
      let cleanContent = (content || "").trim();
      if (!cleanContent && !mediaUrl) {
        throw new HttpException(CHAT_ERROR_MESSAGES.messageContentRequired, HttpStatus.BAD_REQUEST);
      }
      if (!cleanContent && mediaUrl) {
        cleanContent = getAttachmentPlaceholderText(mediaType);
      }

      const participants = await this.data.getParticipants(namespace, threadId);
      const isMember = participants.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException(CHAT_ERROR_MESSAGES.notParticipant, HttpStatus.FORBIDDEN);
      }

      const thread = await this.data.findThreadById(namespace, threadId);
      if (!thread) {
        throw new HttpException(CHAT_ERROR_MESSAGES.threadNotFound, HttpStatus.NOT_FOUND);
      }

      const message = ChatMapper.toMessageEntity(
        randomUUID(),
        threadId,
        userId,
        cleanContent,
        mediaUrl || null,
        resolveMediaType(mediaUrl, mediaType),
      );
      const savedMsg = await this.data.saveMessage(namespace, message);

      thread.lastMessageText = cleanContent.slice(0, THREAD_LAST_MESSAGE_MAX_LENGTH);
      thread.lastMessageAt = new Date();
      thread.lastSenderId = userId;
      thread.updatedBy = userId;
      await this.data.saveThread(namespace, thread);

      const userProfile = await this.data.findDirectoryUserById(namespace, userId);
      const senderName = userProfile?.directory.fullName || DEFAULT_SENDER_NAME;

      const recipientIds = participants.map((p) => p.userId).filter((id) => id !== userId);
      void this.notifications.notify({
        userIds: recipientIds,
        category: NotificationCategory.MESSAGES,
        type: NotificationType.CHAT_MESSAGE,
        title: thread.type === ChatThreadType.GROUP ? thread.name || DEFAULT_GROUP_NOTIFICATION_TITLE : senderName,
        body: cleanContent.slice(0, CHAT_NOTIFICATION_BODY_MAX_LENGTH),
        actorId: userId,
        data: {
          screen: CHAT_NOTIFICATION_SCREEN,
          threadId,
          messageId: savedMsg.id,
        },
      });

      return ChatMapper.toSentMessageResponse(savedMsg, userProfile);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.sendMessage threadId=${threadId} userId=${userId}`, "Could not send the message");
    }
  }

  async searchUsers(userId: string, query: string): Promise<SearchUserResDto[]> {
    try {
      this.logger.debug(`User ${userId} is searching campus members with body ${JSON.stringify(redactSecrets({ query }))}`);
      const namespace = this.tenantContext.getTenantId();
      const list = await this.data.searchDirectoryUsers(namespace, query, userId);
      return list.map((result) => ChatMapper.toSearchUserResponse(result));
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.searchUsers userId=${userId}`, "Could not search campus members");
    }
  }
}
