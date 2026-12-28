import { ChatMessageResDto } from "../dto/response/chat-message.res.dto";
import { ChatThreadResDto, ParticipantSummaryDto } from "../dto/response/chat-thread.res.dto";
import { SearchUserResDto } from "../dto/response/search-user.res.dto";
import { ChatMessage } from "../entity/chat-message.model";
import { ChatParticipant } from "../entity/chat-participant.model";
import { ChatThread } from "../entity/chat-thread.model";
import { ChatMessageStatus } from "../entity/enums/chat-message-status.enum";
import { ChatThreadType } from "../entity/enums/chat-thread-type.enum";
import {
  DEFAULT_MEMBER_NAME,
  DEFAULT_OWN_SENDER_NAME,
  DEFAULT_PARTICIPANT_ROLE,
  DIRECT_CHAT_PARTICIPANT_COUNT,
  GROUP_RECIPIENT_ROLE,
} from "../constants/chat.constants";
import { formatMessageTime, formatThreadDate, getInitials, toIsoStringOrNull } from "../helpers/chat-format.helper";
import { ChatDirectoryMember, ChatDirectoryProfile, ChatDirectoryUser } from "../types/chat.types";

export class ChatMapper {
  static toParticipantSummary(
    userId: string,
    profile: ChatDirectoryProfile | undefined,
    fallbackName: string,
  ): ParticipantSummaryDto {
    const directory = profile?.directory;
    return {
      userId,
      fullName: directory?.fullName || fallbackName,
      usn: directory?.usn || null,
      role: directory?.role || DEFAULT_PARTICIPANT_ROLE,
      initials: getInitials(directory?.fullName || fallbackName),
      department: directory?.department || null,
      photoKey: profile?.photoKey || null,
    };
  }

  static toDirectoryRecipient(userId: string, directoryUser: ChatDirectoryUser): ParticipantSummaryDto {
    const directory = directoryUser.directory;
    return {
      userId,
      fullName: directory.fullName,
      // Synthetic placement / recruiter rows have no usn; the key is omitted from the JSON as before.
      usn: directory.usn as string | null,
      role: directory.role,
      initials: getInitials(directory.fullName),
      department: directory.department,
      photoKey: directoryUser.photoKey || null,
    };
  }

  static toGroupRecipient(
    threadId: string,
    groupName: string,
    participantsCount: number,
    photoKey: string | null,
  ): ParticipantSummaryDto {
    return {
      userId: threadId,
      fullName: groupName,
      usn: null,
      role: GROUP_RECIPIENT_ROLE,
      initials: getInitials(groupName),
      department: `${participantsCount} members`,
      photoKey,
    };
  }

  static toGroupThreadResponse(
    thread: ChatThread,
    groupName: string,
    photoKey: string | null,
    participants: ParticipantSummaryDto[],
  ): ChatThreadResDto {
    return {
      id: thread.id,
      type: thread.type,
      name: groupName,
      photoKey,
      recipient: ChatMapper.toGroupRecipient(thread.id, groupName, participants.length, photoKey),
      participantsCount: participants.length,
      participants,
      lastMessageText: thread.lastMessageText || null,
      lastMessageAt: toIsoStringOrNull(thread.lastMessageAt),
      formattedDate: formatThreadDate(thread.lastMessageAt || thread.createdAt),
      unreadCount: 0,
    };
  }

  static toDirectThreadListResponse(thread: ChatThread, recipient: ParticipantSummaryDto): ChatThreadResDto {
    return {
      id: thread.id,
      type: thread.type,
      name: null,
      photoKey: null,
      recipient,
      participantsCount: DIRECT_CHAT_PARTICIPANT_COUNT,
      lastMessageText: thread.lastMessageText || null,
      lastMessageAt: toIsoStringOrNull(thread.lastMessageAt),
      formattedDate: formatThreadDate(thread.lastMessageAt || thread.createdAt),
      unreadCount: 0,
    };
  }

  static toThreadDetailResponse(
    thread: ChatThread,
    recipient: ParticipantSummaryDto,
    participants: ParticipantSummaryDto[],
  ): ChatThreadResDto {
    return {
      id: thread.id,
      type: thread.type,
      name: thread.name || null,
      photoKey: thread.photoKey || null,
      recipient,
      participantsCount: participants.length,
      participants,
      lastMessageText: thread.lastMessageText || null,
      lastMessageAt: toIsoStringOrNull(thread.lastMessageAt),
      formattedDate: formatThreadDate(thread.lastMessageAt || thread.createdAt),
      unreadCount: 0,
    };
  }

  static toStartedDirectThreadResponse(thread: ChatThread, recipient: ParticipantSummaryDto): ChatThreadResDto {
    return {
      id: thread.id,
      type: thread.type,
      recipient,
      lastMessageText: thread.lastMessageText,
      lastMessageAt: toIsoStringOrNull(thread.lastMessageAt),
      formattedDate: formatThreadDate(thread.lastMessageAt || thread.createdAt),
      unreadCount: 0,
    };
  }

  static toMessageResponse(
    message: ChatMessage,
    senderProfile: ChatDirectoryProfile | undefined,
    viewerUserId: string,
  ): ChatMessageResDto {
    const directory = senderProfile?.directory;
    return {
      id: message.id,
      threadId: message.threadId,
      senderId: message.senderId,
      senderName: directory?.fullName || DEFAULT_MEMBER_NAME,
      senderUsn: directory?.usn || null,
      senderPhotoKey: senderProfile?.photoKey || null,
      senderInitials: getInitials(directory?.fullName || DEFAULT_MEMBER_NAME),
      content: message.content,
      mediaUrl: message.mediaUrl || null,
      mediaType: message.mediaType || null,
      status: message.status,
      isMine: message.senderId === viewerUserId,
      createdAt: new Date(message.createdAt).toISOString(),
      formattedTime: formatMessageTime(message.createdAt),
    };
  }

  static toSentMessageResponse(message: ChatMessage, sender: ChatDirectoryUser | null): ChatMessageResDto {
    return {
      id: message.id,
      threadId: message.threadId,
      senderId: message.senderId,
      senderName: sender?.directory.fullName || DEFAULT_OWN_SENDER_NAME,
      senderUsn: sender?.directory.usn || null,
      content: message.content,
      mediaUrl: message.mediaUrl || null,
      mediaType: message.mediaType || null,
      status: message.status,
      isMine: true,
      createdAt: new Date(message.createdAt).toISOString(),
      formattedTime: formatMessageTime(message.createdAt),
    };
  }

  static toSearchUserResponse(result: ChatDirectoryMember): SearchUserResDto {
    return {
      userId: result.userId,
      fullName: result.directory.fullName,
      usn: result.directory.usn,
      collegeEmail: result.directory.collegeEmail,
      role: result.directory.role,
      department: result.directory.department,
      initials: getInitials(result.directory.fullName),
      photoKey: result.photoKey || null,
    };
  }

  static toGroupThreadEntity(threadId: string, name: string, photoKey: string | null, actorId: string): ChatThread {
    const thread = new ChatThread();
    thread.id = threadId;
    thread.type = ChatThreadType.GROUP;
    thread.name = name;
    thread.photoKey = photoKey;
    thread.lastMessageText = null;
    thread.lastMessageAt = new Date();
    thread.lastSenderId = null;
    thread.createdBy = actorId;
    thread.updatedBy = actorId;
    return thread;
  }

  static toDirectThreadEntity(threadId: string, actorId: string): ChatThread {
    const thread = new ChatThread();
    thread.id = threadId;
    thread.type = ChatThreadType.DIRECT;
    thread.lastMessageText = null;
    thread.lastMessageAt = null;
    thread.lastSenderId = null;
    thread.createdBy = actorId;
    thread.updatedBy = actorId;
    return thread;
  }

  static toParticipantEntity(participantId: string, threadId: string, userId: string, actorId: string): ChatParticipant {
    const participant = new ChatParticipant();
    participant.id = participantId;
    participant.threadId = threadId;
    participant.userId = userId;
    participant.createdBy = actorId;
    participant.updatedBy = actorId;
    return participant;
  }

  static toMessageEntity(
    messageId: string,
    threadId: string,
    senderId: string,
    content: string,
    mediaUrl: string | null,
    mediaType: string | null,
  ): ChatMessage {
    const message = new ChatMessage();
    message.id = messageId;
    message.threadId = threadId;
    message.senderId = senderId;
    message.content = content;
    message.mediaUrl = mediaUrl;
    message.mediaType = mediaType;
    message.status = ChatMessageStatus.SENT;
    message.createdBy = senderId;
    message.updatedBy = senderId;
    return message;
  }
}
