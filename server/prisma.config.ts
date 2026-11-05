import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Read directly rather than with env(), which throws when unset: `prisma generate` runs
  // during the Docker build, where no database exists. Commands that connect still fail clearly.
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
