import { ChangePayExternalLoginResponse } from "../types/food.types";

/** ChangePay usually answers JSON, but some error pages are plain text; keep the text so it can be reported. */
export function parseChangePayPayload(text: string): unknown {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function describeChangePayFailure(payload: unknown, text: string, statusText: string): string {
  return typeof payload === "object" && payload && "message" in payload
    ? String((payload as { message: unknown }).message)
    : text || statusText;
}

export function extractExternalLoginToken(response: ChangePayExternalLoginResponse | null): string | undefined {
  return [
    response?.token,
    response?.access_token,
    response?.jwt,
    response?.data?.token,
    response?.data?.access_token,
    response?.data?.jwt,
  ]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find(Boolean);
}
