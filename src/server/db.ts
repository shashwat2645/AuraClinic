import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "../db/schema.ts";

const { Pool } = pg;

export const createPool = () => {
  return new Pool({
    host: process.env.SQL_HOST || "localhost",
    port: parseInt(process.env.SQL_PORT || "5432"),
    user: process.env.SQL_USER || "postgres",
    password: process.env.SQL_PASSWORD || "postgres_password",
    database: process.env.SQL_DB_NAME || "healthcare_db",
    connectionTimeoutMillis: 15000,
  });
};

const pool = createPool();

pool.on("error", (err) => {
  console.error("Unexpected error on idle SQL pool client:", err);
});

export const db = drizzle(pool, { schema });

// Helper to execute inside a robust query handler
export async function runQuery<T>(queryFn: () => Promise<T>): Promise<T> {
  try {
    return await queryFn();
  } catch (error) {
    console.error("Database query failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
