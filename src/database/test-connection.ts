
import {
  pool,
  testDatabaseConnection,
} from "./database.js";

async function main() {
  try {
    console.log("Connecting to Neon PostgreSQL...");

    const result = await testDatabaseConnection();

    console.log("Database connection successful!");
    console.log("Database:", result.database_name);
    console.log("Server time:", result.current_time);
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
