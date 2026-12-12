import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { NotificationCategory } from "src/modules/notification/entity/enums/notification-category.enum";
import { NotificationType } from "src/modules/notification/entity/enums/notification-type.enum";
import { NotificationService } from "src/modules/notification/service/notification.service";
import { ChatDataService } from "./chat-data.service";
import { ChatThread } from "../entity/chat-thread.model";
import { ChatParticipant } from "../entity/chat-participant.model";
import { ChatMessage } from "../entity/chat-message.model";
import { ChatThreadType } from "../entity/enums/chat-thread-type.enum";
import { ChatMessageStatus } from "../entity/enums/chat-message-status.enum";
import { ChatThreadResDto, ParticipantSummaryDto } from "../dto/response/chat-thread.res.dto";
import { ChatMessageResDto } from "../dto/response/chat-message.res.dto";
import { SearchUserResDto } from "../dto/response/search-user.res.dto";

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly data: ChatDataService,
    private readonly tenantContext: TenantContextService,
    private readonly notifications: NotificationService,
  ) {}

  private get namespace(): string {
    return this.tenantContext.getTenantId();
  }

  private initials(name: string): string {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "U";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  private formatDate(date: Date | null | undefined): string | null {
    if (!date) return null;
    const d = new Date(date);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();

    if (isSameDay) {
      return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
    }

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
    return `${months[d.getMonth()]} ${d.getDate()}`;
  }

  private formatTime(date: Date | null | undefined): string {
    if (!date) return "";
    const d = new Date(date);
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
  }

  async getThreads(userId: string): Promise<ChatThreadResDto[]> {
    try {
      this.logger.debug(`getThreads userId=${userId}`);
      const threads = await this.data.findThreadsForUser(this.namespace, userId);
      // Return group threads, or direct threads with at least one message sent
      const activeThreads = threads.filter(
        (t) =>
          t.type === ChatThreadType.GROUP ||
          (t.lastMessageText && t.lastMessageText.trim().length > 0),
      );
      if (!activeThreads.length) return [];

      // Collect all relevant participant user IDs
      const allUserIds = new Set<string>();
      activeThreads.forEach((t) => {
        t.participants?.forEach((p) => allUserIds.add(p.userId));
      });

      const dirMap = await this.data.findDirectoryUsersByUserIds(this.namespace, Array.from(allUserIds));

      return activeThreads.map((thread) => {
        const isGroup = thread.type === ChatThreadType.GROUP;

        if (isGroup) {
          const groupParticipants: ParticipantSummaryDto[] = (thread.participants || []).map((p) => {
            const info = dirMap.get(p.userId);
            const dir = info?.directory;
            return {
              userId: p.userId,
              fullName: dir?.fullName || "Member",
              usn: dir?.usn || null,
              role: dir?.role || "STUDENT",
              initials: this.initials(dir?.fullName || "Member"),
              department: dir?.department || null,
              photoKey: info?.photoKey || null,
            };
          });

          const groupName = thread.name || "Group Chat";
          const count = groupParticipants.length;

          const recipient: ParticipantSummaryDto = {
            userId: thread.id,
            fullName: groupName,
            usn: null,
            role: "Group",
            initials: this.initials(groupName),
            department: `${count} members`,
            photoKey: thread.photoKey || null,
          };

          return {
            id: thread.id,
            type: thread.type,
            name: groupName,
            photoKey: thread.photoKey || null,
            recipient,
            participantsCount: count,
            participants: groupParticipants,
            lastMessageText: thread.lastMessageText || null,
            lastMessageAt: thread.lastMessageAt ? new Date(thread.lastMessageAt).toISOString() : null,
            formattedDate: this.formatDate(thread.lastMessageAt || thread.createdAt),
            unreadCount: 0,
          };
        }

        // DIRECT chat thread
        const otherParticipant = thread.participants?.find((p) => p.userId !== userId);
        const otherUserId = otherParticipant?.userId || "";
        const info = dirMap.get(otherUserId);
        const dir = info?.directory;

        const recipient: ParticipantSummaryDto = {
          userId: otherUserId,
          fullName: dir?.fullName || "Campus Member",
          usn: dir?.usn || null,
          role: dir?.role || "STUDENT",
          initials: this.initials(dir?.fullName || "Campus Member"),
          department: dir?.department || null,
          photoKey: info?.photoKey || null,
        };

        return {
          id: thread.id,
          type: thread.type,
          name: null,
          photoKey: null,
          recipient,
          participantsCount: 2,
          lastMessageText: thread.lastMessageText || null,
          lastMessageAt: thread.lastMessageAt ? new Date(thread.lastMessageAt).toISOString() : null,
          formattedDate: this.formatDate(thread.lastMessageAt || thread.createdAt),
          unreadCount: 0,
        };
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.getThreads userId=${userId}`,
        "Could not load your conversations",
      );
    }
  }

  async createGroupChat(
    userId: string,
    name: string,
    memberUserIds: string[],
    photoKey?: string,
  ): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(`createGroupChat userId=${userId}`);
      const groupName = (name || "").trim();
      if (!groupName) {
        throw new HttpException("Group name is required", HttpStatus.BAD_REQUEST);
      }

      const uniqueMembers = Array.from(new Set(memberUserIds.filter((id) => id && id !== userId)));
      if (!uniqueMembers.length) {
        throw new HttpException(
          "Please select at least 1 other campus member to create a group",
          HttpStatus.BAD_REQUEST,
        );
      }

      // Verify all members exist in the directory
      const dirMap = await this.data.findDirectoryUsersByUserIds(this.namespace, [userId, ...uniqueMembers]);
      if (uniqueMembers.some((id) => !dirMap.has(id))) {
        throw new HttpException(
          "One or more selected participants were not found on this campus",
          HttpStatus.BAD_REQUEST,
        );
      }

      const threadId = randomUUID();
      const thread = new ChatThread();
      thread.id = threadId;
      thread.type = ChatThreadType.GROUP;
      thread.name = groupName;
      thread.photoKey = photoKey || null;
      thread.lastMessageText = null;
      thread.lastMessageAt = new Date();
      thread.lastSenderId = null;
      thread.createdBy = userId;
      thread.updatedBy = userId;
      await this.data.saveThread(this.namespace, thread);

      // Add creator and all participants
      const allParticipantIds = [userId, ...uniqueMembers];
      const participants: ChatParticipant[] = allParticipantIds.map((pUserId) => {
        const p = new ChatParticipant();
        p.id = randomUUID();
        p.threadId = threadId;
        p.userId = pUserId;
        p.createdBy = userId;
        p.updatedBy = userId;
        return p;
      });
      await this.data.saveParticipants(this.namespace, participants);

      const participantDtos: ParticipantSummaryDto[] = allParticipantIds.map((pId) => {
        const info = dirMap.get(pId);
        const dir = info?.directory;
        return {
          userId: pId,
          fullName: dir?.fullName || "Member",
          usn: dir?.usn || null,
          role: dir?.role || "STUDENT",
          initials: this.initials(dir?.fullName || "Member"),
          department: dir?.department || null,
          photoKey: info?.photoKey || null,
        };
      });

      const recipient: ParticipantSummaryDto = {
        userId: threadId,
        fullName: groupName,
        usn: null,
        role: "Group",
        initials: this.initials(groupName),
        department: `${participantDtos.length} members`,
        photoKey: null,
      };

      return {
        id: thread.id,
        type: thread.type,
        name: groupName,
        photoKey: null,
        recipient,
        participantsCount: participantDtos.length,
        participants: participantDtos,
        lastMessageText: null,
        lastMessageAt: thread.lastMessageAt ? new Date(thread.lastMessageAt).toISOString() : null,
        formattedDate: this.formatDate(thread.lastMessageAt || thread.createdAt),
        unreadCount: 0,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.createGroupChat userId=${userId}`,
        "Could not create the group",
      );
    }
  }

  async getThreadDetails(userId: string, threadId: string): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(`getThreadDetails userId=${userId} threadId=${threadId}`);
      const thread = await this.data.findThreadById(this.namespace, threadId);
      if (!thread) {
        throw new HttpException("Conversation thread not found", HttpStatus.NOT_FOUND);
      }

      const isMember = thread.participants?.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException("You are not a participant in this conversation", HttpStatus.FORBIDDEN);
      }

      const participantUserIds = (thread.participants || []).map((p) => p.userId);
      const dirMap = await this.data.findDirectoryUsersByUserIds(this.namespace, participantUserIds);

      const isGroup = thread.type === ChatThreadType.GROUP;
      const participantDtos: ParticipantSummaryDto[] = participantUserIds.map((pId) => {
        const info = dirMap.get(pId);
        const dir = info?.directory;
        return {
          userId: pId,
          fullName: dir?.fullName || "Member",
          usn: dir?.usn || null,
          role: dir?.role || "STUDENT",
          initials: this.initials(dir?.fullName || "Member"),
          department: dir?.department || null,
          photoKey: info?.photoKey || null,
        };
      });

      const groupName = isGroup ? (thread.name || "Group Chat") : (participantDtos.find((p) => p.userId !== userId)?.fullName || "Member");

      const recipient: ParticipantSummaryDto = isGroup
        ? {
            userId: thread.id,
            fullName: groupName,
            usn: null,
            role: "Group",
            initials: this.initials(groupName),
            department: `${participantDtos.length} members`,
            photoKey: thread.photoKey || null,
          }
        : participantDtos.find((p) => p.userId !== userId) || {
            userId: "",
            fullName: "Campus Member",
            usn: null,
            role: "STUDENT",
            initials: "CM",
            department: null,
            photoKey: null,
          };

      return {
        id: thread.id,
        type: thread.type,
        name: thread.name || null,
        photoKey: thread.photoKey || null,
        recipient,
        participantsCount: participantDtos.length,
        participants: participantDtos,
        lastMessageText: thread.lastMessageText || null,
        lastMessageAt: thread.lastMessageAt ? new Date(thread.lastMessageAt).toISOString() : null,
        formattedDate: this.formatDate(thread.lastMessageAt || thread.createdAt),
        unreadCount: 0,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.getThreadDetails userId=${userId} threadId=${threadId}`,
        "Could not load the conversation",
      );
    }
  }

  async updateGroupChat(
    userId: string,
    threadId: string,
    dto: { name?: string; photoKey?: string; addMemberUserIds?: string[]; removeUserId?: string },
  ): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(`updateGroupChat userId=${userId} threadId=${threadId}`);
      const thread = await this.data.findThreadById(this.namespace, threadId);
      if (!thread) {
        throw new HttpException("Conversation thread not found", HttpStatus.NOT_FOUND);
      }
      if (thread.type !== ChatThreadType.GROUP) {
        throw new HttpException("Only group conversations can be edited", HttpStatus.BAD_REQUEST);
      }

      const participants = await this.data.getParticipants(this.namespace, threadId);
      const isMember = participants.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException("You are not a participant in this conversation", HttpStatus.FORBIDDEN);
      }

      if (dto.photoKey !== undefined) {
        thread.photoKey = dto.photoKey;
        thread.updatedBy = userId;
        await this.data.saveThread(this.namespace, thread);
      }

      // 1. Update Group Name if provided
      if (dto.name !== undefined) {
        const cleanName = dto.name.trim();
        if (!cleanName) {
          throw new HttpException("Group name cannot be empty", HttpStatus.BAD_REQUEST);
        }
        thread.name = cleanName;
        thread.updatedBy = userId;
        await this.data.saveThread(this.namespace, thread);
      }

      // 2. Add members if provided
      if (dto.addMemberUserIds && dto.addMemberUserIds.length > 0) {
        const existingUserIds = new Set(participants.map((p) => p.userId));
        const toAdd = dto.addMemberUserIds.filter((id) => id && !existingUserIds.has(id));

        if (toAdd.length > 0) {
          const newParticipants: ChatParticipant[] = toAdd.map((newUserId) => {
            const p = new ChatParticipant();
            p.id = randomUUID();
            p.threadId = threadId;
            p.userId = newUserId;
            p.createdBy = userId;
            p.updatedBy = userId;
            return p;
          });
          await this.data.saveParticipants(this.namespace, newParticipants);
        }
      }

      // 3. Remove a member if requested
      if (dto.removeUserId) {
        if (participants.length <= 2) {
          throw new HttpException("Groups must have at least 2 participants", HttpStatus.BAD_REQUEST);
        }
        await this.data.removeParticipant(this.namespace, threadId, dto.removeUserId);
      }

      return this.getThreadDetails(userId, threadId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.updateGroupChat userId=${userId} threadId=${threadId}`,
        "Could not update the group",
      );
    }
  }

  async getMessages(userId: string, threadId: string): Promise<ChatMessageResDto[]> {
    try {
      this.logger.debug(`getMessages userId=${userId} threadId=${threadId}`);
      const participants = await this.data.getParticipants(this.namespace, threadId);
      const isMember = participants.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException("You are not a participant in this conversation", HttpStatus.FORBIDDEN);
      }

      // Mark as read
      await this.data.markParticipantRead(this.namespace, threadId, userId);

      const messages = await this.data.findMessagesForThread(this.namespace, threadId);
      const senderIds = Array.from(new Set(messages.map((m) => m.senderId)));
      const dirMap = await this.data.findDirectoryUsersByUserIds(this.namespace, senderIds);

      return messages.map((m) => {
        const info = dirMap.get(m.senderId);
        const dir = info?.directory;
        return {
          id: m.id,
          threadId: m.threadId,
          senderId: m.senderId,
          senderName: dir?.fullName || "Member",
          senderUsn: dir?.usn || null,
          senderPhotoKey: info?.photoKey || null,
          senderInitials: this.initials(dir?.fullName || "Member"),
          content: m.content,
          mediaUrl: m.mediaUrl || null,
          mediaType: m.mediaType || null,
          status: m.status,
          isMine: m.senderId === userId,
          createdAt: new Date(m.createdAt).toISOString(),
          formattedTime: this.formatTime(m.createdAt),
        };
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.getMessages userId=${userId} threadId=${threadId}`,
        "Could not load messages",
      );
    }
  }

  async startDirectChat(userId: string, recipientUserId: string): Promise<ChatThreadResDto> {
    try {
      this.logger.debug(`startDirectChat userId=${userId} recipientUserId=${recipientUserId}`);
      const targetRecipientId =
        recipientUserId === "system" || recipientUserId === "placement-officer"
          ? "22222222-2222-4222-8222-222222222224"
          : recipientUserId;

      if (userId === targetRecipientId) {
        throw new HttpException("You cannot start a chat with yourself", HttpStatus.BAD_REQUEST);
      }

      // Verify recipient exists
      const recipientUser = await this.data.findDirectoryUserById(this.namespace, targetRecipientId);
      if (!recipientUser) {
        throw new HttpException("Recipient user not found on this campus", HttpStatus.NOT_FOUND);
      }

      // Check if a direct thread already exists
      let thread = await this.data.findDirectThreadBetween(this.namespace, userId, targetRecipientId);
      if (!thread) {
        const threadId = randomUUID();
        thread = new ChatThread();
        thread.id = threadId;
        thread.type = ChatThreadType.DIRECT;
        thread.lastMessageText = null;
        thread.lastMessageAt = null;
        thread.lastSenderId = null;
        thread.createdBy = userId;
        thread.updatedBy = userId;
        await this.data.saveThread(this.namespace, thread);

        const p1 = new ChatParticipant();
        p1.id = randomUUID();
        p1.threadId = threadId;
        p1.userId = userId;
        p1.createdBy = userId;
        p1.updatedBy = userId;
        await this.data.saveParticipant(this.namespace, p1);

        const p2 = new ChatParticipant();
        p2.id = randomUUID();
        p2.threadId = threadId;
        p2.userId = targetRecipientId;
        p2.createdBy = userId;
        p2.updatedBy = userId;
        await this.data.saveParticipant(this.namespace, p2);
      }

      const dir = recipientUser.directory;
      const recipient: ParticipantSummaryDto = {
        userId: recipientUserId,
        fullName: dir.fullName,
        usn: dir.usn,
        role: dir.role,
        initials: this.initials(dir.fullName),
        department: dir.department,
        photoKey: recipientUser.photoKey || null,
      };

      return {
        id: thread.id,
        type: thread.type,
        recipient,
        lastMessageText: thread.lastMessageText,
        lastMessageAt: thread.lastMessageAt ? new Date(thread.lastMessageAt).toISOString() : null,
        formattedDate: this.formatDate(thread.lastMessageAt || thread.createdAt),
        unreadCount: 0,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.startDirectChat userId=${userId} recipientUserId=${recipientUserId}`,
        "Could not start the conversation",
      );
    }
  }

  async sendMessage(userId: string, threadId: string, content: string, mediaUrl?: string, mediaType?: string): Promise<ChatMessageResDto> {
    try {
      this.logger.debug(`sendMessage userId=${userId} threadId=${threadId}`);
      let cleanContent = (content || "").trim();
      if (!cleanContent && !mediaUrl) {
        throw new HttpException("Message content or attachment is required", HttpStatus.BAD_REQUEST);
      }
      if (!cleanContent && mediaUrl) {
        cleanContent = mediaType === "VIDEO" ? "🎥 Video" : "📷 Photo";
      }

      const participants = await this.data.getParticipants(this.namespace, threadId);
      const isMember = participants.some((p) => p.userId === userId);
      if (!isMember) {
        throw new HttpException("You are not a participant in this conversation", HttpStatus.FORBIDDEN);
      }

      const thread = await this.data.findThreadById(this.namespace, threadId);
      if (!thread) {
        throw new HttpException("Conversation thread not found", HttpStatus.NOT_FOUND);
      }

      const message = new ChatMessage();
      message.id = randomUUID();
      message.threadId = threadId;
      message.senderId = userId;
      message.content = cleanContent;
      message.mediaUrl = mediaUrl || null;
      message.mediaType = mediaType || (mediaUrl ? (/\.(mp4|mov|m4v|webm)/i.test(mediaUrl) || mediaUrl.includes("type=video") ? "VIDEO" : "IMAGE") : null);
      message.status = ChatMessageStatus.SENT;
      message.createdBy = userId;
      message.updatedBy = userId;
      const savedMsg = await this.data.saveMessage(this.namespace, message);

      // Update thread summary
      thread.lastMessageText = cleanContent.slice(0, 480);
      thread.lastMessageAt = new Date();
      thread.lastSenderId = userId;
      thread.updatedBy = userId;
      await this.data.saveThread(this.namespace, thread);

      const userProfile = await this.data.findDirectoryUserById(this.namespace, userId);
      const senderName = userProfile?.directory.fullName || "Someone";

      const recipientIds = participants.map((p) => p.userId).filter((id) => id !== userId);
      void this.notifications.notify({
        userIds: recipientIds,
        category: NotificationCategory.MESSAGES,
        type: NotificationType.CHAT_MESSAGE,
        title: thread.type === ChatThreadType.GROUP ? thread.name || "Group chat" : senderName,
        body: cleanContent.slice(0, 140),
        actorId: userId,
        data: {
          screen: "chat",
          threadId,
          messageId: savedMsg.id,
        },
      });

      return {
        id: savedMsg.id,
        threadId: savedMsg.threadId,
        senderId: savedMsg.senderId,
        senderName: userProfile?.directory.fullName || "Me",
        senderUsn: userProfile?.directory.usn || null,
        content: savedMsg.content,
        mediaUrl: savedMsg.mediaUrl || null,
        mediaType: savedMsg.mediaType || null,
        status: savedMsg.status,
        isMine: true,
        createdAt: new Date(savedMsg.createdAt).toISOString(),
        formattedTime: this.formatTime(savedMsg.createdAt),
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.sendMessage userId=${userId} threadId=${threadId}`,
        "Could not send the message",
      );
    }
  }

  async searchUsers(userId: string, query: string): Promise<SearchUserResDto[]> {
    try {
      this.logger.debug(`searchUsers userId=${userId}`);
      const list = await this.data.searchDirectoryUsers(this.namespace, query, userId);
      return list.map(({ user, directory, photoKey }) => ({
        userId: user.id,
        fullName: directory.fullName,
        usn: directory.usn,
        collegeEmail: directory.collegeEmail,
        role: directory.role,
        department: directory.department,
        initials: this.initials(directory.fullName),
        photoKey: photoKey || null,
      }));
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `ChatService.searchUsers userId=${userId}`,
        "Could not search campus members",
      );
    }
  }
}