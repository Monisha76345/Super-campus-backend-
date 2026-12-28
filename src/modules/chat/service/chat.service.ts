import { forwardRef, HttpException, HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { getAuditContext } from "src/core/audit/audit-context";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { paginated } from "src/core/common/http/paginated";
import { toPageWindow } from "src/core/common/http/pagination.helper";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { PaginatedResult } from "src/core/common/types/pagination.types";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { ModerationPolicyService } from "src/modules/moderation/service/moderation-policy.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { UserDirectoryService } from "src/modules/user/service/user-directory.service";
import { ChatDataService } from "./chat-data.service";
import { ChatThreadType } from "../entity/enums/chat-thread-type.enum";
import { ChatThreadResDto, ParticipantSummaryDto } from "../dto/response/chat-thread.res.dto";
import { ChatMessageResDto } from "../dto/response/chat-message.res.dto";
import { SearchUserResDto } from "../dto/response/search-user.res.dto";
import { UpdateGroupChatReqDto } from "../dto/request/update-group-chat.req.dto";
import { SearchUsersQueryDto } from "../dto/request/search-users-query.req.dto";
import { ChatMapper } from "../mapper/chat.mapper";
import { getAttachmentPlaceholderText, resolveMediaType } from "../helpers/chat-format.helper";
import {
  buildPlacementOfficerDirectoryUser,
  isPlacementOfficerId,
  toChatDirectoryMembers,
  toChatDirectoryProfileMap,
  toChatDirectoryUser,
} from "../helpers/chat-directory.helper";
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
import type {
  ChatDirectoryProfileMap,
  ChatDirectoryUser,
  ChatModerationTarget,
} from "../types/chat.types";

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly data: ChatDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
    private readonly userDirectory: UserDirectoryService,
    @Inject(forwardRef(() => ModerationPolicyService)) private readonly moderation: ModerationPolicyService,
  ) {}

  async getThreads(userId: string, query: PaginationQueryDto): Promise<PaginatedResult<ChatThreadResDto>> {
    try {
      this.logger.debug(`User ${userId} is listing chat threads with body ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const excludedUserIds = await this.moderation.getExcludedUserIds(namespace, userId);
      const [activeThreads, total] = await this.data.findActiveThreadsPageForUser(
        namespace,
        userId,
        toPageWindow(query),
        excludedUserIds,
      );
      if (!activeThreads.length) return paginated([], { page: query.page, limit: query.limit, total });

      const allUserIds = new Set<string>();
      activeThreads.forEach((t) => {
        t.participants?.forEach((p) => allUserIds.add(p.userId));
      });

      const dirMap = await this.loadDirectoryProfileMap(namespace, Array.from(allUserIds));

      const threads = activeThreads.map((thread) => {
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
      return paginated(threads, { page: query.page, limit: query.limit, total });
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
      await this.moderation.assertContentClean([groupName]);

      const uniqueMembers = Array.from(new Set(memberUserIds.filter((id) => id && id !== userId)));
      if (!uniqueMembers.length) {
        throw new HttpException(CHAT_ERROR_MESSAGES.groupMemberRequired, HttpStatus.BAD_REQUEST);
      }
      for (const memberId of uniqueMembers) {
        await this.moderation.assertNotBlocked(namespace, userId, memberId);
      }

      const dirMap = await this.loadDirectoryProfileMap(namespace, [userId, ...uniqueMembers]);
      if (uniqueMembers.some((id) => !dirMap.has(id))) {
        throw new HttpException(CHAT_ERROR_MESSAGES.groupMembersNotFound, HttpStatus.BAD_REQUEST);
      }

      const threadId = randomUUID();
      const thread = ChatMapper.toGroupThreadEntity(threadId, groupName, photoKey || null, userId);
      const allParticipantIds = [userId, ...uniqueMembers];
      const participants = allParticipantIds.map((participantUserId) =>
        ChatMapper.toParticipantEntity(randomUUID(), threadId, participantUserId, userId),
      );
      await this.data.transaction(namespace, async (tx) => {
        await tx.saveThread(thread);
        await tx.saveParticipants(participants);
      });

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
      const dirMap = await this.loadDirectoryProfileMap(namespace, participantUserIds);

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
      const actorId = getAuditContext().userId ?? userId;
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

      const cleanName = dto.name !== undefined ? dto.name.trim() : undefined;
      if (cleanName !== undefined && !cleanName) {
        throw new HttpException(CHAT_ERROR_MESSAGES.groupNameEmpty, HttpStatus.BAD_REQUEST);
      }
      if (cleanName) {
        await this.moderation.assertContentClean([cleanName]);
      }
      if (dto.removeUserId && participants.length <= MIN_GROUP_PARTICIPANTS) {
        throw new HttpException(CHAT_ERROR_MESSAGES.groupMinimumParticipants, HttpStatus.BAD_REQUEST);
      }

      const existingUserIds = new Set(participants.map((p) => p.userId));
      const toAdd = Array.from(new Set((dto.addMemberUserIds ?? []).filter((id) => id && !existingUserIds.has(id))));
      for (const memberId of toAdd) {
        await this.moderation.assertNotBlocked(namespace, userId, memberId);
      }
      const removeUserId = dto.removeUserId;

      await this.data.transaction(namespace, async (tx) => {
        if (dto.photoKey !== undefined || cleanName !== undefined) {
          if (dto.photoKey !== undefined) thread.photoKey = dto.photoKey;
          if (cleanName !== undefined) thread.name = cleanName;
          thread.updatedBy = userId;
          await tx.saveThread(thread);
        }

        if (toAdd.length > 0) {
          // A removed member still owns the (threadId, userId) unique row, so re-adding restores it.
          const restoredUserIds = await tx.findRemovedParticipantUserIds(threadId, toAdd);
          await tx.restoreParticipants(threadId, restoredUserIds, actorId);
          const restored = new Set(restoredUserIds);
          const newParticipants = toAdd
            .filter((newUserId) => !restored.has(newUserId))
            .map((newUserId) => ChatMapper.toParticipantEntity(randomUUID(), threadId, newUserId, userId));
          if (newParticipants.length > 0) {
            await tx.saveParticipants(newParticipants);
          }
        }

        if (removeUserId) {
          await tx.softDeleteParticipant(threadId, removeUserId, actorId);
        }
      });

      return await this.getThreadDetails(userId, threadId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.updateGroupChat threadId=${threadId} userId=${userId}`, "Could not update the group chat");
    }
  }

  async getMessages(userId: string, threadId: string, query: PaginationQueryDto): Promise<PaginatedResult<ChatMessageResDto>> {
    try {
      this.logger.debug(
        `User ${userId} is loading messages of thread ${threadId} with body ${JSON.stringify(redactSecrets(query))}`,
      );
      const namespace = this.tenantContext.getTenantId();
      const participants = await this.data.getParticipants(namespace, threadId);
      const isMember = participants.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException(CHAT_ERROR_MESSAGES.notParticipant, HttpStatus.FORBIDDEN);
      }

      await this.data.markParticipantRead(namespace, threadId, userId);

      const excludedUserIds = await this.moderation.getExcludedUserIds(namespace, userId);
      const [newestFirst, total] = await this.data.findMessagesPageForThread(
        namespace,
        threadId,
        toPageWindow(query),
        excludedUserIds,
      );
      const messages = newestFirst.reverse();
      const senderIds = Array.from(new Set(messages.map((m) => m.senderId)));
      const dirMap = await this.loadDirectoryProfileMap(namespace, senderIds);

      return paginated(
        messages.map((m) => ChatMapper.toMessageResponse(m, dirMap.get(m.senderId), userId)),
        { page: query.page, limit: query.limit, total },
      );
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
      await this.moderation.assertNotBlocked(namespace, userId, targetRecipientId);

      const recipientUser = await this.findDirectoryUser(namespace, targetRecipientId);
      if (!recipientUser) {
        throw new HttpException(CHAT_ERROR_MESSAGES.recipientNotFound, HttpStatus.NOT_FOUND);
      }

      let thread = await this.data.findDirectThreadBetween(namespace, userId, targetRecipientId);
      if (!thread) {
        const threadId = randomUUID();
        const newThread = ChatMapper.toDirectThreadEntity(threadId, userId);
        const participants = [
          ChatMapper.toParticipantEntity(randomUUID(), threadId, userId, userId),
          ChatMapper.toParticipantEntity(randomUUID(), threadId, targetRecipientId, userId),
        ];
        await this.data.transaction(namespace, async (tx) => {
          await tx.saveThread(newThread);
          await tx.saveParticipants(participants);
        });
        thread = newThread;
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
      if (cleanContent) {
        await this.moderation.assertContentClean([cleanContent]);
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
      if (thread.type === ChatThreadType.DIRECT) {
        const peerId = participants.find((p) => p.userId !== userId)?.userId;
        if (peerId) {
          await this.moderation.assertNotBlocked(namespace, userId, peerId);
        }
      }

      const message = ChatMapper.toMessageEntity(
        randomUUID(),
        threadId,
        userId,
        cleanContent,
        mediaUrl || null,
        resolveMediaType(mediaUrl, mediaType),
      );
      const savedMsg = await this.data.transaction(namespace, async (tx) => {
        const saved = await tx.saveMessage(message);
        thread.lastMessageText = cleanContent.slice(0, THREAD_LAST_MESSAGE_MAX_LENGTH);
        thread.lastMessageAt = new Date();
        thread.lastSenderId = userId;
        thread.updatedBy = userId;
        await tx.saveThread(thread);
        return saved;
      });

      const userProfile = await this.findDirectoryUser(namespace, userId);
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

  async searchUsers(userId: string, query: SearchUsersQueryDto): Promise<PaginatedResult<SearchUserResDto>> {
    try {
      this.logger.debug(`User ${userId} is searching campus members with body ${JSON.stringify(redactSecrets(query))}`);
      const namespace = this.tenantContext.getTenantId();
      const excludedUserIds = await this.moderation.getExcludedUserIds(namespace, userId);
      const window = toPageWindow(query);
      const { profiles, total } = await this.userDirectory.searchDirectoryMembersPage(namespace, {
        query: query.query?.trim() || undefined,
        excludeUserId: userId,
        excludeUserIds: excludedUserIds,
        skip: window.skip,
        take: window.take,
      });
      const members = toChatDirectoryMembers(profiles).map((member) => ChatMapper.toSearchUserResponse(member));
      return paginated(members, { page: query.page, limit: query.limit, total });
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.searchUsers userId=${userId}`, "Could not search campus members");
    }
  }

  private async loadDirectoryProfileMap(namespace: string, userIds: string[]): Promise<ChatDirectoryProfileMap> {
    try {
      this.logger.debug(`Loading directory profiles of ${userIds.length} chat member(s) in namespace ${namespace}`);
      const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, userIds);
      return toChatDirectoryProfileMap(profiles);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.loadDirectoryProfileMap count=${userIds.length} namespace=${namespace}`,
        "Could not load the campus members",
      );
    }
  }

  private async findDirectoryUser(namespace: string, userId: string): Promise<ChatDirectoryUser | null> {
    try {
      this.logger.debug(`Loading directory user ${userId} in namespace ${namespace}`);
      const profiles = await this.userDirectory.findUserDirectoryProfiles(namespace, [userId]);
      const profile = profiles[0];
      if (profile) return toChatDirectoryUser(profile);
      return isPlacementOfficerId(userId) ? buildPlacementOfficerDirectoryUser() : null;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.findDirectoryUser userId=${userId} namespace=${namespace}`, "Could not load the campus member");
    }
  }

  async getMessageForModeration(
    namespace: string,
    messageId: string,
    callerId: string,
  ): Promise<ChatModerationTarget> {
    try {
      this.logger.debug(`Loading chat message ${messageId} for moderation by ${callerId} in namespace ${namespace}`);
      const message = await this.data.findMessageById(namespace, messageId);
      if (!message) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      const participants = await this.data.getParticipants(namespace, message.threadId);
      const isParticipant = participants.some((participant) => participant.userId === callerId);
      if (!isParticipant) {
        return { exists: false, targetAuthorId: null, parentTargetId: null, contentSnapshot: null };
      }
      return {
        exists: true,
        targetAuthorId: message.senderId,
        parentTargetId: message.threadId,
        contentSnapshot: message.content || message.mediaUrl,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.getMessageForModeration messageId=${messageId}`, "Could not inspect the message");
    }
  }

  async removeMessageForModeration(namespace: string, messageId: string, actorId: string): Promise<boolean> {
    try {
      this.logger.debug(`Moderator ${actorId} removing chat message ${messageId} in namespace ${namespace}`);
      const message = await this.data.findMessageById(namespace, messageId);
      if (!message) return false;
      await this.data.softDeleteMessage(namespace, messageId, actorId);
      return true;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChatService.removeMessageForModeration messageId=${messageId}`, "Could not remove the message");
    }
  }
}
