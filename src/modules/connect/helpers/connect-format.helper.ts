import { randomUUID } from "crypto";
import type { DirectoryPersonSummary } from "src/modules/user/types/user-directory.types";
import {
  ACHIEVEMENT_BULLET_PATTERN,
  ACHIEVEMENT_ID_PREFIX,
  DEFAULT_ACHIEVEMENT_BADGE,
  DEFAULT_ACHIEVEMENT_DATE,
  DEFAULT_INITIALS,
  EVENT_MONTH_LABELS,
  EVENT_TIME_LOCALE,
  INITIALS_LENGTH,
  SHORT_ID_LENGTH,
  SYSTEM_CREATOR_ID,
} from "../constants/connect.constants";
import { ConnectionStatus } from "../entity/enums/connection-status.enum";
import { MemberConnectionStatus } from "../entity/enums/member-connection-status.enum";
import type { ClubAchievementInput, ClubAchievementItem } from "../types/connect.types";

export function buildInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return DEFAULT_INITIALS;
  if (parts.length === 1) return parts[0].slice(0, INITIALS_LENGTH).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function buildJoinedMemberInitials(fullName: string): string {
  return fullName
    .split(" ")
    .map((part: string) => part.charAt(0))
    .join("")
    .slice(0, INITIALS_LENGTH)
    .toUpperCase();
}

export function formatEventDate(date: Date): string {
  const d = new Date(date);
  return `${EVENT_MONTH_LABELS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatEventTime(date: Date): string {
  const d = new Date(date);
  return d.toLocaleTimeString(EVENT_TIME_LOCALE, { hour: "numeric", minute: "2-digit", hour12: true });
}

export function buildMemberHandle(directory: DirectoryPersonSummary): string {
  const email = directory.collegeEmail || null;
  return email
    ? `@${email.split("@")[0]}`
    : `@${directory.fullName.toLowerCase().replace(/\s+/g, "_")}`;
}

export function formatBatchLabel(batch: string | null | undefined): string | null {
  return batch ? `Batch ${batch}` : null;
}

export function resolveMemberConnectionStatus(status: string, isRequester: boolean): MemberConnectionStatus {
  if (status === ConnectionStatus.ACCEPTED) return MemberConnectionStatus.ACCEPTED;
  if (status === ConnectionStatus.PENDING) {
    return isRequester ? MemberConnectionStatus.PENDING : MemberConnectionStatus.INCOMING_REQUEST;
  }
  return MemberConnectionStatus.NONE;
}

export function buildShortId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, SHORT_ID_LENGTH)}`;
}

export function isSystemCreator(createdBy: string | null | undefined): boolean {
  return !createdBy || createdBy === SYSTEM_CREATOR_ID;
}

function buildTitleOnlyAchievement(clubId: string, rawTitle: string): ClubAchievementItem {
  return {
    id: buildShortId(ACHIEVEMENT_ID_PREFIX),
    clubId,
    title: rawTitle.replace(ACHIEVEMENT_BULLET_PATTERN, ""),
    description: "",
    badgeText: DEFAULT_ACHIEVEMENT_BADGE,
    date: DEFAULT_ACHIEVEMENT_DATE,
  };
}

function isFilledAchievement(achievement: ClubAchievementInput | null | undefined): boolean {
  if (!achievement) return false;
  if (typeof achievement === "string") return Boolean(achievement.trim());
  return typeof achievement === "object" && Boolean(achievement.title && achievement.title.trim());
}

export function buildClubAchievements(
  achievements: ClubAchievementInput[] | string | undefined,
  clubId: string,
): ClubAchievementItem[] {
  if (typeof achievements === "string" && achievements.trim()) {
    return achievements
      .split("\n")
      .map((line: string) => line.trim())
      .filter(Boolean)
      .map((line: string) => buildTitleOnlyAchievement(clubId, line));
  }
  if (achievements && Array.isArray(achievements) && achievements.length > 0) {
    return achievements.filter(isFilledAchievement).map((achievement) => {
      if (typeof achievement === "string") {
        return buildTitleOnlyAchievement(clubId, achievement.trim());
      }
      return {
        id: buildShortId(ACHIEVEMENT_ID_PREFIX),
        clubId,
        title: achievement.title.trim(),
        description: achievement.description?.trim() || "",
        badgeText: achievement.badgeText?.trim() || DEFAULT_ACHIEVEMENT_BADGE,
        date: achievement.date?.trim() || DEFAULT_ACHIEVEMENT_DATE,
      };
    });
  }
  return [];
}
