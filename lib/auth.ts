import crypto from "node:crypto";
import { cookies } from "next/headers";
import { ensureBootstrap, getPrisma } from "./db";
import { generateSalt, hashPassword, verifyPassword } from "./password";
import type { SessionUser } from "./types";

export const SESSION_COOKIE = "cis_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12;

const FALLBACK_SECRET =
  "unilag-mfb-credit-intelligence-development-secret-change-in-production";

function sessionSecret(): string {
  return process.env.AUTH_SECRET || FALLBACK_SECRET;
}

interface SessionPayload extends SessionUser {
  exp: number;
}

function sign(data: string): string {
  return crypto
    .createHmac("sha256", sessionSecret())
    .update(data)
    .digest("base64url");
}

export function createSessionToken(user: SessionUser): string {
  const payload: SessionPayload = {
    username: user.username,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, signature] = parts;
  const expected = sign(encoded);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    actualBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;
    if (
      typeof payload.username !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export function sessionMaxAge(): number {
  return SESSION_TTL_SECONDS;
}

export async function authenticate(
  username: string,
  password: string,
): Promise<SessionUser | null> {
  await ensureBootstrap();
  const row = await getPrisma().user.findFirst({
    where: { username, active: true },
    select: { username: true, role: true, passwordHash: true, salt: true },
  });
  if (!row) {
    return null;
  }
  if (!verifyPassword(password, row.salt, row.passwordHash)) {
    return null;
  }
  return { username: row.username, role: row.role };
}

export async function createUser(
  username: string,
  password: string,
  role: string,
): Promise<void> {
  const salt = generateSalt();
  const passwordHash = hashPassword(password, salt);
  await getPrisma().user.create({
    data: {
      username,
      passwordHash,
      salt,
      role,
      createdAt: new Date(),
    },
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    return null;
  }
  const row = await getPrisma().user.findFirst({
    where: { username: payload.username, active: true },
    select: { username: true, role: true },
  });
  return row ? { username: row.username, role: row.role } : null;
}
