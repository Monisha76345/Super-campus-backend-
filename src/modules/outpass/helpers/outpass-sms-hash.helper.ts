import * as crypto from "crypto";

export function encryptPasswordSha1(password: string): string {
  const hash = crypto.createHash("sha1");
  hash.update(password, "latin1");
  return hash.digest("hex");
}

export function generateSmsHashKey(username: string, senderId: string, content: string, secureKey: string): string {
  const finalString = `${username.trim()}${senderId.trim()}${content.trim()}${secureKey.trim()}`;
  const hash = crypto.createHash("sha512");
  hash.update(finalString);
  return hash.digest("hex");
}
