import { EntityManager, In } from "typeorm";
import { ChatThread } from "../entity/chat-thread.model";
import { ChatParticipant } from "../entity/chat-participant.model";
import { ChatMessage } from "../entity/chat-message.model";
import { ChatThreadType } from "../entity/enums/chat-thread-type.enum";
import { CampusDirectory } from "src/modules/user/entity/campus-directory.model";
import { UserProfile } from "src/modules/user/entity/profile.model";
import { UserAccount } from "src/modules/user/entity/user.model";
import { AccountStatus } from "src/modules/user/entity/enums/account-status.enum";
import {
  CAMPUS_ADMIN_ROLE,
  CAMPUS_RECRUITER_NAME,
  DIRECTORY_SEARCH_LIMIT,
  PLACEMENT_CELL_NAME,
  PLACEMENT_OFFICER_ALIASES,
  PLACEMENT_OFFICER_DIRECTORY_ID,
  PLACEMENT_OFFICER_EMAIL,
  PLACEMENT_OFFICER_USER_ID,
  PLACEMENT_TRAINING_DEPARTMENT,
} from "../constants/chat.constants";
import { ChatDirectoryProfileMap, ChatDirectoryUser } from "../types/chat.types";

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

  async findThreadsForUser(userId: string): Promise<ChatThread[]> {
    const threadIdsSubQuery = this.manager
      .getRepository(ChatParticipant)
      .createQueryBuilder("cp")
      .select("cp.threadId")
      .where("cp.userId = :userId", { userId });

    return this.manager
      .getRepository(ChatThread)
      .createQueryBuilder("thread")
      .leftJoinAndSelect("thread.participants", "participants")
      .where(`thread.id IN (${threadIdsSubQuery.getQuery()})`)
      .setParameters(threadIdsSubQuery.getParameters())
      .orderBy("COALESCE(thread.lastMessageAt, thread.createdAt)", "DESC")
      .getMany();
  }

  async findMessagesForThread(threadId: string): Promise<ChatMessage[]> {
    return this.manager.getRepository(ChatMessage).find({
      where: { threadId },
      order: { createdAt: "ASC" },
    });
  }

  async markParticipantRead(threadId: string, userId: string): Promise<void> {
    await this.manager
      .getRepository(ChatParticipant)
      .update({ threadId, userId }, { lastReadAt: new Date() });
  }

  async getParticipants(threadId: string): Promise<ChatParticipant[]> {
    return this.manager.getRepository(ChatParticipant).find({
      where: { threadId },
    });
  }

  async removeParticipant(threadId: string, userId: string): Promise<void> {
    await this.manager.getRepository(ChatParticipant).delete({ threadId, userId });
  }

  async findDirectoryUserById(userId: string): Promise<ChatDirectoryUser | null> {
    const user = await this.manager.getRepository(UserAccount).findOne({ where: { id: userId } });
    if (!user) {
      if (userId === PLACEMENT_OFFICER_USER_ID || PLACEMENT_OFFICER_ALIASES.includes(userId)) {
        return {
          directory: {
            id: PLACEMENT_OFFICER_DIRECTORY_ID,
            fullName: PLACEMENT_CELL_NAME,
            role: CAMPUS_ADMIN_ROLE,
            collegeEmail: PLACEMENT_OFFICER_EMAIL,
            department: PLACEMENT_TRAINING_DEPARTMENT,
          } as unknown as CampusDirectory,
          user: {
            id: PLACEMENT_OFFICER_USER_ID,
            email: PLACEMENT_OFFICER_EMAIL,
            directoryId: PLACEMENT_OFFICER_DIRECTORY_ID,
          } as unknown as UserAccount,
          photoKey: null,
        };
      }
      return null;
    }

    let directory: CampusDirectory | null = user.directoryId
      ? await this.manager.getRepository(CampusDirectory).findOne({ where: { id: user.directoryId } })
      : null;

    if (!directory) {
      directory = {
        id: user.id,
        fullName: user.loginId?.split("@")[0] || CAMPUS_RECRUITER_NAME,
        role: CAMPUS_ADMIN_ROLE,
        collegeEmail: user.loginId,
        department: PLACEMENT_CELL_NAME,
      } as unknown as CampusDirectory;
    }

    const profile = await this.manager.getRepository(UserProfile).findOne({ where: { userId }, select: ["id", "userId", "photoKey"] });
    return { directory, user, photoKey: profile?.photoKey ?? null };
  }

  async findDirectoryUsersByUserIds(userIds: string[]): Promise<ChatDirectoryProfileMap> {
    const map: ChatDirectoryProfileMap = new Map();
    if (!userIds.length) return map;

    const users = await this.manager.getRepository(UserAccount).find({
      where: { id: In(userIds) },
    });
    const dirIds = users.map((u) => u.directoryId).filter(Boolean);
    if (!dirIds.length) return map;

    const directories = await this.manager.getRepository(CampusDirectory).find({
      where: { id: In(dirIds) },
    });
    const profiles = await this.manager.getRepository(UserProfile).find({
      where: { userId: In(userIds) },
      select: ["id", "userId", "photoKey"],
    });
    const dirMap = new Map(directories.map((d) => [d.id, d]));
    const photoMap = new Map(profiles.map((p) => [p.userId, p.photoKey]));

    for (const u of users) {
      const d = dirMap.get(u.directoryId);
      if (d) {
        map.set(u.id, {
          directory: d,
          photoKey: photoMap.get(u.id) || null,
        });
      }
    }
    return map;
  }

  async searchDirectoryUsers(query: string, excludeUserId: string): Promise<ChatDirectoryUser[]> {
    const cleanQ = query.trim().toLowerCase();
    const dirQb = this.manager
      .getRepository(CampusDirectory)
      .createQueryBuilder("d");

    if (cleanQ) {
      dirQb.where("(LOWER(d.fullName) LIKE :q OR LOWER(d.usn) LIKE :q OR LOWER(d.collegeEmail) LIKE :q)", {
        q: `%${cleanQ}%`,
      });
    }

    dirQb.orderBy("d.fullName", "ASC").take(DIRECTORY_SEARCH_LIMIT);
    const directories = await dirQb.getMany();
    if (!directories.length) return [];

    const dirIds = directories.map((d) => d.id);
    const users = await this.manager.getRepository(UserAccount).find({
      where: {
        directoryId: In(dirIds),
        status: AccountStatus.ACTIVE,
      },
    });

    const activeUserIds = users.map((u) => u.id).filter((id) => id !== excludeUserId);
    const profiles = activeUserIds.length
      ? await this.manager.getRepository(UserProfile).find({
          where: { userId: In(activeUserIds) },
          select: ["id", "userId", "photoKey"],
        })
      : [];
    const photoMap = new Map(profiles.map((p) => [p.userId, p.photoKey]));

    const userMap = new Map<string, UserAccount>();
    users.forEach((u) => {
      if (u.id !== excludeUserId) {
        userMap.set(u.directoryId, u);
      }
    });

    const results: ChatDirectoryUser[] = [];
    directories.forEach((d) => {
      const u = userMap.get(d.id);
      if (u) {
        results.push({ user: u, directory: d, photoKey: photoMap.get(u.id) || null });
      }
    });

    return results;
  }
}
