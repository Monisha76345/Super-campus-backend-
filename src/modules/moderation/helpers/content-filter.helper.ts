import { HttpException, HttpStatus } from "@nestjs/common";
import {
  LEETSPEAK_CHAR_MAP,
  MODERATION_MESSAGES,
  MULTI_WHITESPACE_PATTERN,
  NON_ALNUM_WHITESPACE_PATTERN,
  PROHIBITED_CONTENT_PHRASES,
  PROHIBITED_CONTENT_TERMS,
  REPEATED_CHAR_PATTERN,
} from "../constants/moderation.constants";

const PROHIBITED_TERM_SET = new Set(PROHIBITED_CONTENT_TERMS);

/** Normalizes casing, common leetspeak substitutions, repeated letters, and punctuation for moderation matching. */
export function normalizeModerationText(input: string): string {
  const lowered = input.toLowerCase();
  let mapped = "";
  for (const ch of lowered) {
    mapped += LEETSPEAK_CHAR_MAP[ch] ?? ch;
  }
  return mapped
    .replace(REPEATED_CHAR_PATTERN, "$1")
    .replace(NON_ALNUM_WHITESPACE_PATTERN, " ")
    .replace(MULTI_WHITESPACE_PATTERN, " ")
    .trim();
}

export function containsObjectionableText(text: string | null | undefined): boolean {
  if (!text || !text.trim()) {
    return false;
  }
  const normalized = normalizeModerationText(text);
  if (!normalized) {
    return false;
  }

  for (const phrase of PROHIBITED_CONTENT_PHRASES) {
    if (
      normalized === phrase ||
      normalized.startsWith(`${phrase} `) ||
      normalized.endsWith(` ${phrase}`) ||
      normalized.includes(` ${phrase} `)
    ) {
      return true;
    }
  }

  const tokens = normalized.split(" ");
  for (const token of tokens) {
    if (PROHIBITED_TERM_SET.has(token)) {
      return true;
    }
  }

  return false;
}

export function assertCleanModerationTexts(texts: Array<string | null | undefined>): void {
  for (const text of texts) {
    if (containsObjectionableText(text)) {
      throw new HttpException(MODERATION_MESSAGES.CONTENT_FILTER_REJECTED, HttpStatus.BAD_REQUEST);
    }
  }
}
