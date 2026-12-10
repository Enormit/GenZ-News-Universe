import { defineConfig } from "drizzle-kit";
import { loadLocalEnv } from "./src/be/db/load-env";

loadLocalEnv();

export default defineConfig({
  schema: "./src/be/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL || "",
  },
});
