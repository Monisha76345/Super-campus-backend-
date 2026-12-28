import { Brackets, EntityManager, In, IsNull, Not } from "typeorm";
import type { PageWindow } from "src/core/common/types/pagination.types";
import { ChatThread } from "../entity/chat-thread.model";
import { ChatParticipant } from "../entity/chat-participant.model";
import { ChatMessage } from "../entity/chat-message.model";
import { ChatThreadType } from "../entity/enums/chat-thread-type.enum";
import { groupParticipantsByThreadId } from "../helpers/chat-participant.helper";

export class ChatRepository {
  constructor(private readonly manager: EntityManager) {}

  async saveThread(thread: ChatThread): Promise<ChatThread> {
    return this.manager.getRepository(ChatThread).save(thread);
  }

  async findThreadById(id: string): Promise<ChatThread | null> {
    return this.manager.getRepository(ChatThread).findOne({
      where: { id },
      relations: ["participants"],
    });
  }

  async findDirectThreadBetween(userA: string, userB: string): Promise<ChatThread | null> {
    const qb = this.manager
      .getRepository(ChatThread)
      .createQueryBuilder("thread")
      .innerJoin("thread.participants", "p1", "p1.userId = :userA", { userA })
      .innerJoin("thread.participants", "p2", "p2.userId = :userB", { userB })
      .leftJoinAndSelect("thread.participants", "allParticipants")
      .where("thread.type = :type", { type: ChatThreadType.DIRECT });

    return qb.getOne();
  }

  async saveParticipants(participants: ChatParticipant[]): Promise<ChatParticipant[]> {
    return this.manager.getRepository(ChatParticipant).save(participants);
  }

  async saveMessage(message: ChatMessage): Promise<ChatMessage> {
    return this.manager.getRepository(ChatMessage).save(message);
  }

  /** Direct threads are listed only once a message has been sent in them; participants are attached per page. */
  async findActiveThreadsPageForUser(
    userId: string,
    window: PageWindow,
    excludedUserIds?: string[],
  ): Promise<[ChatThread[], number]> {
    const threadIdsSubQuery = this.manager
      .getRepository(ChatParticipant)
      .createQueryBuilder("cp")
      .select("cp.threadId")
      .where("cp.userId = :userId", { userId });

    const qb = this.manager
      .getRepository(ChatThread)
      .createQueryBuilder("thread")
      .where(`thread.id IN (${threadIdsSubQuery.getQuery()})`)
      .andWhere(
        new Brackets((active) => {
          active
            .where("thread.type = :groupType", { groupType: ChatThreadType.GROUP })
            .orWhere("TRIM(COALESCE(thread.lastMessageText, '')) <> ''");
        }),
      )
      .setParameters(threadIdsSubQuery.getParameters());

    if (excludedUserIds?.length) {
      const blockedDirectSubQuery = this.manager
        .getRepository(ChatParticipant)
        .createQueryBuilder("bcp")
        .select("bcp.threadId")
        .where("bcp.userId IN (:...excludedUserIds)", { excludedUserIds });
      qb.andWhere(
        `(thread.type <> :directType OR thread.id NOT IN (${blockedDirectSubQuery.getQuery()}))`,
        { directType: ChatThreadType.DIRECT, ...blockedDirectSubQuery.getParameters() },
      );
    }

    const [threads, total] = await qb
      .orderBy("COALESCE(thread.lastMessageAt, thread.createdAt)", "DESC")
      .addOrderBy("thread.id", "DESC")
      .skip(window.skip)
      .take(window.take)
      .getManyAndCount();
    if (!threads.length) return [threads, total];

    const participants = await this.manager.getRepository(ChatParticipant).find({
      where: { threadId: In(threads.map((thread) => thread.id)) },
    });
    const participantsByThread = groupParticipantsByThreadId(participants);
    for (const thread of threads) {
      thread.participants = participantsByThread.get(thread.id) ?? [];
    }
    return [threads, total];
  }

  /** Newest messages first, so page 1 is the latest window of the conversation. */
  async findMessagesPageForThread(
    threadId: string,
    window: PageWindow,
    excludedSenderIds?: string[],
  ): Promise<[ChatMessage[], number]> {
    return this.manager.getRepository(ChatMessage).findAndCount({
      where: {
        threadId,
        ...(excludedSenderIds?.length ? { senderId: Not(In(excludedSenderIds)) } : {}),
      },
      order: { createdAt: "DESC", id: "DESC" },
      skip: window.skip,
      take: window.take,
    });
  }

  async findMessageById(id: string): Promise<ChatMessage | null> {
    return this.manager.getRepository(ChatMessage).findOne({
      where: { id },
    });
  }

  async softDeleteMessage(id: string, actorId: string): Promise<void> {
    const repo = this.manager.getRepository(ChatMessage);
    await repo.update(id, { deletedBy: actorId, updatedBy: actorId });
    await repo.softDelete(id);
  }

  async markParticipantRead(threadId: string, userId: string): Promise<void> {
    await this.manager
      .getRepository(ChatParticipant)
      .update({ threadId, userId, deletedAt: IsNull() }, { lastReadAt: new Date() });
  }

  async getParticipants(threadId: string): Promise<ChatParticipant[]> {
    return this.manager.getRepository(ChatParticipant).find({
      where: { threadId },
    });
  }

  /** Users among `userIds` whose membership of the thread was soft-deleted (the unique key still holds their row). */
  async findRemovedParticipantUserIds(threadId: string, userIds: string[]): Promise<string[]> {
    if (!userIds.length) return [];
    const rows = await this.manager.getRepository(ChatParticipant).find({
      where: { threadId, userId: In(userIds), deletedAt: Not(IsNull()) },
      select: ["id", "userId"],
      withDeleted: true,
    });
    return rows.map((row) => row.userId);
  }

  async restoreParticipants(threadId: string, userIds: string[], actorId: string): Promise<void> {
    if (!userIds.length) return;
    await this.manager
      .getRepository(ChatParticipant)
      .update(
        { threadId, userId: In(userIds), deletedAt: Not(IsNull()) },
        { deletedAt: null, deletedBy: null, lastReadAt: null, updatedBy: actorId },
      );
  }

  async softDeleteParticipant(threadId: string, userId: string, actorId: string): Promise<void> {
    const repository = this.manager.getRepository(ChatParticipant);
    const activeRow = { threadId, userId, deletedAt: IsNull() };
    await repository.update(activeRow, { deletedBy: actorId, updatedBy: actorId });
    await repository.softDelete(activeRow);
  }
}
