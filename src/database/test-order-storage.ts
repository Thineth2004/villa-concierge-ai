
import {
  submitOrder,
  type OrderItemInput,
} from "../services/order-service.js";

import { pool } from "./database.js";

async function main() {
  try {
    console.log("Testing PostgreSQL order storage...");

    const testItems: OrderItemInput[] = [
      { itemId: "FI-001", quantity: 2 },
      { itemId: "FI-004", quantity: 1 },
    ];

    const savedOrder = await submitOrder(
      "Database Test Guest",
      "999",
      testItems
    );

    console.log("\nOrder saved successfully!");
    console.log(savedOrder);

    const result = await pool.query(
      "SELECT * FROM orders WHERE id = $1",
      [savedOrder.id]
    );

    console.log("\nRetrieved order from Neon:");
    console.log(result.rows[0]);

    if (result.rows.length !== 1) {
      throw new Error("Saved order could not be retrieved");
    }

    console.log("\nPostgreSQL storage test passed!");
  } catch (error) {
    console.error("\nPostgreSQL storage test failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
