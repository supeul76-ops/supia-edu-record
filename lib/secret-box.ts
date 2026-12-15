import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { readEnv } from "./env";

/*
 * 구글 드라이브 접근 열쇠(refresh token)를 장부에 넣기 전에 암호화한다.
 * 장부가 새어 나가도 SESSION_SECRET 없이는 열쇠를 쓸 수 없다.
 */

function key(): Buffer {
  return createHash("sha256").update(`drive:${readEnv("SESSION_SECRET")}`).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function decryptSecret(sealed: string): string {
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}
