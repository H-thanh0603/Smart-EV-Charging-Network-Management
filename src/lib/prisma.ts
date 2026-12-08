import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getEnv, isProduction } from "./env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Lazy-init Postgres client (Prisma 7 + @prisma/adapter-pg):
// Importing modules that transitively import `prisma` (pure unit tests, rust-anything
// recorder, Next build) will not throw until the first database query actually runs.
function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const connectionString = getEnv("DATABASE_URL");
    const adapter = new PrismaPg({ connectionString });
    const client = new PrismaClient({ adapter });
    if (!isProduction()) {
      globalForPrisma.prisma = client;
    }
    return client;
  }
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
