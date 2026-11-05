import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import { config } from "./config.js";

// Prisma 7 uses a driver adapter (node-postgres) instead of a native query engine.
const adapter = new PrismaPg({ connectionString: config.DATABASE_URL });

export const prisma = new PrismaClient({
  adapter,
  log: config.isProd ? ["error"] : ["warn", "error"],
});
