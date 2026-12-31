import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";
import { generateSalt, hashPassword } from "./password";

declare global {
  var __cisPrisma: PrismaClient | undefined;
  var __cisBootstrap: Promise<void> | undefined;
}

export function bootstrapConfigured(): boolean {
  return Boolean(process.env.CIS_BOOTSTRAP_USER && process.env.CIS_BOOTSTRAP_PASSWORD);
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export function getPrisma(): PrismaClient {
  if (!globalThis.__cisPrisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL is not configured. Set it to a PostgreSQL connection string.",
      );
    }
    const adapter = new PrismaPg({ connectionString });
    globalThis.__cisPrisma = new PrismaClient({ adapter });
  }
  return globalThis.__cisPrisma;
}

async function bootstrapAdmin(): Promise<void> {
  const username = process.env.CIS_BOOTSTRAP_USER;
  const password = process.env.CIS_BOOTSTRAP_PASSWORD;
  if (!username || !password) {
    return;
  }

  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({
    where: { username },
    select: { id: true },
  });
  if (existing) {
    return;
  }

  const salt = generateSalt();
  const passwordHash = hashPassword(password, salt);
  try {
    await prisma.user.create({
      data: {
        username,
        passwordHash,
        salt,
        role: "Administrator",
        active: true,
      },
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }
}

export function ensureBootstrap(): Promise<void> {
  if (!globalThis.__cisBootstrap) {
    globalThis.__cisBootstrap = bootstrapAdmin().catch((error: unknown) => {
      globalThis.__cisBootstrap = undefined;
      throw error;
    });
  }
  return globalThis.__cisBootstrap;
}

export async function audit(
  username: string,
  action: string,
  entityType = "",
  entityId: string | number = "",
  details = "",
): Promise<void> {
  await getPrisma().auditLog.create({
    data: {
      username,
      action,
      entityType,
      entityId: String(entityId),
      details: String(details).slice(0, 2000),
    },
  });
}
