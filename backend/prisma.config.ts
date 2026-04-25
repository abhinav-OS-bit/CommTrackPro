
// Load .env.local so Prisma CLI picks up DATABASE_URL and DIRECT_URL
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" }); // fallback

import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  engine: "classic",
  datasource: {
    url: env("DATABASE_URL"),
    directUrl: env("DIRECT_URL"),
  },
});
