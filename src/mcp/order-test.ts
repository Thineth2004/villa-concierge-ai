
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const client = new Client({
  name: "villa-concierge-order-test",
  version: "1.0.0",
});

const transport = new StdioClientTransport({
  command: "node",
  args: ["--import", "tsx", "src/mcp/server.ts"],
});

async function main() {
  try {
    await client.connect(transport);

    console.log("Connected to MCP server.");

    // Simulate a customer confirming an order.
    const result = await client.callTool({
      name: "submit_order",
      arguments: {
        customerName: "Test Guest",
        roomNumber: "101",
        items: [
          {
            itemId: "FI-001",
            quantity: 2,
          },
          {
            itemId: "FI-004",
            quantity: 1,
          },
        ],
        confirmed: true,
      },
    });

    console.log("\nOrder submission result:");

    for (const block of result.content) {
      if (block.type === "text") {
        console.log(block.text);
      }
    }

    if (result.isError) {
      throw new Error("Order submission failed.");
    }

  } catch (error) {
    console.error("Order test error:", error);
  } finally {
    await client.close();
    console.log("\nMCP connection closed.");
  }
}

main();
