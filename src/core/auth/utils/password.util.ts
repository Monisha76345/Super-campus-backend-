import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { PASSWORD_HASH_KEY_LENGTH, PASSWORD_HASH_SCHEME, PASSWORD_SALT_BYTES } from "../constants/auth.constants";

const scrypt = promisify(scryptCallback);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(PASSWORD_SALT_BYTES).toString("hex");
  const derived = (await scrypt(password, salt, PASSWORD_HASH_KEY_LENGTH)) as Buffer;
  return `${PASSWORD_HASH_SCHEME}$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== PASSWORD_HASH_SCHEME || !salt || !hash) {
    return false;
  }
  const derived = (await scrypt(password, salt, PASSWORD_HASH_KEY_LENGTH)) as Buffer;
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== derived.length) {
    return false;
  }
  return timingSafeEqual(expected, derived);
}
