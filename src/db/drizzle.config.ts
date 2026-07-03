import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: {
    host: process.env.SQL_HOST || "localhost",
    port: parseInt(process.env.SQL_PORT || "5432"),
    user: process.env.SQL_ADMIN_USER || process.env.SQL_USER || "postgres",
    password: process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD || "postgres_password",
    database: process.env.SQL_DB_NAME || "healthcare_db",
    ssl: false,
  },
  verbose: true,
});
