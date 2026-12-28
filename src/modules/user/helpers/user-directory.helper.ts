import { CampusDirectory } from "../entity/campus-directory.model";
import { UserProfile } from "../entity/profile.model";
import { UserAccount } from "../entity/user.model";
import { UserMapper } from "../mapper/user.mapper";
import type { DirectoryLoginLookup, UserDirectoryProfile } from "../types/user-directory.types";

/** Joins accounts with their directory rows and photos in memory, keeping the order of `users`. */
export function joinUserDirectoryProfiles(
  users: UserAccount[],
  directories: CampusDirectory[],
  photos: UserProfile[],
): UserDirectoryProfile[] {
  const directoryById = new Map(directories.map((directory) => [directory.id, directory]));
  const photoByUserId = new Map(photos.map((profile) => [profile.userId, profile.photoKey]));
  return users.map((user) =>
    UserMapper.toUserDirectoryProfile(
      user,
      (user.directoryId && directoryById.get(user.directoryId)) || null,
      photoByUserId.get(user.id) ?? null,
    ),
  );
}

/** Pairs each directory row (in directory order) with its linked account; rows without an account are dropped. */
export function joinDirectoryMembers(
  directories: CampusDirectory[],
  users: UserAccount[],
  photos: UserProfile[],
): UserDirectoryProfile[] {
  const userByDirectoryId = new Map(users.map((user) => [user.directoryId, user]));
  const photoByUserId = new Map(photos.map((profile) => [profile.userId, profile.photoKey]));
  const members: UserDirectoryProfile[] = [];
  for (const directory of directories) {
    const user = userByDirectoryId.get(directory.id);
    if (user) {
      members.push(UserMapper.toUserDirectoryProfile(user, directory, photoByUserId.get(user.id) ?? null));
    }
  }
  return members;
}

/** A user-id match wins over a college-email match. */
export function pickLoginDirectory(rows: CampusDirectory[], lookup: DirectoryLoginLookup): CampusDirectory | null {
  if (!rows.length) return null;
  return (lookup.userId && rows.find((row) => row.userId === lookup.userId)) || rows[0];
}

export function toDirectorySearchPattern(query: string | undefined): string | undefined {
  const cleaned = query?.trim().toLowerCase();
  return cleaned ? `%${cleaned}%` : undefined;
}

export function mergeExcludedUserIds(
  excludeUserId: string | undefined,
  excludeUserIds: string[] | undefined,
): string[] {
  return Array.from(new Set([excludeUserId ?? "", ...(excludeUserIds ?? [])].filter(Boolean)));
}
