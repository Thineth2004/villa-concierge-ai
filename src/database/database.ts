
import "dotenv/config";

import { Pool } from "pg";

// Make sure the database connection string exists.
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing from environment variables.");
}

// Create a reusable PostgreSQL connection pool.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Handle unexpected connection errors.
pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error);
});

// Test the database connection.
export async function testDatabaseConnection() {
  const result = await pool.query(
    "SELECT NOW() AS current_time, current_database() AS database_name"
  );

  return result.rows[0];
}
