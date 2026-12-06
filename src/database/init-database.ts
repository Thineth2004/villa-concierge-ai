
import { pool } from "./database.js";

async function initializeDatabase() {
  try {
    console.log("Creating orders table...");

    await pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        room_number TEXT NOT NULL,
        items JSONB NOT NULL,
        total INTEGER NOT NULL CHECK (total >= 0),
        currency TEXT NOT NULL DEFAULT 'LKR',
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    console.log("Orders table created successfully!");

    // Create an index for retrieving orders by creation time.
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_created_at
      ON orders (created_at DESC);
    `);

    console.log("Database indexes created successfully!");
  } catch (error) {
    console.error("Database initialization failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initializeDatabase();
