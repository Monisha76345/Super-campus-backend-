import { ChatMessage } from "../entity/chat-message.model";
import { ChatParticipant } from "../entity/chat-participant.model";
import { ChatThread } from "../entity/chat-thread.model";

/** Directory facts chat shows about a person. `usn` is absent on synthetic placement / recruiter rows. */
export interface ChatDirectoryPerson {
  fullName: string;
  usn?: string;
  role: string;
  collegeEmail: string;
  department: string | null;
}

export type ChatDirectoryProfile = {
  directory: ChatDirectoryPerson;
  photoKey: string | null;
};

export type ChatDirectoryUser = ChatDirectoryProfile & {
  userId: string;
};

/** Search result backed by a real directory row, so `usn` is always present. */
export type ChatDirectoryMember = {
  userId: string;
  directory: Required<ChatDirectoryPerson>;
  photoKey: string | null;
};

export type ChatDirectoryProfileMap = Map<string, ChatDirectoryProfile>;

/** Writes available inside one chat transaction. */
export interface ChatTransaction {
  saveThread(thread: ChatThread): Promise<ChatThread>;
  saveParticipants(participants: ChatParticipant[]): Promise<ChatParticipant[]>;
  saveMessage(message: ChatMessage): Promise<ChatMessage>;
  findRemovedParticipantUserIds(threadId: string, userIds: string[]): Promise<string[]>;
  restoreParticipants(threadId: string, userIds: string[], actorId: string): Promise<void>;
  softDeleteParticipant(threadId: string, userId: string, actorId: string): Promise<void>;
}

export interface ChatModerationTarget {
  exists: boolean;
  targetAuthorId: string | null;
  parentTargetId: string | null;
  contentSnapshot: string | null;
}
