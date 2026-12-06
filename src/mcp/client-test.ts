
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const client = new Client({
  name: "villa-concierge-client",
  version: "1.0.0",
});

const transport = new StdioClientTransport({
  command: "node",
  args: ["--import", "tsx", "src/mcp/server.ts"],
});

async function main() {
  try {
    // 1. Connect to the MCP server
    await client.connect(transport);

    console.log("Connected to VillaConcierge MCP server!");

    // 2. Retrieve available tools
    const { tools } = await client.listTools();

    console.log("\nAvailable MCP tools:");

    for (const tool of tools) {
      console.log(`- ${tool.name}: ${tool.description}`);
    }

    // 3. Call the get_menu tool
    console.log("\nCalling get_menu...");

    const result = await client.callTool({
      name: "get_menu",
      arguments: {},
    });

    if (result.isError) {
      throw new Error(JSON.stringify(result.content));
    }

    console.log("\nMenu result:");

    for (const block of result.content) {
      if (block.type === "text") {
        console.log(block.text);
      }
    }
  } catch (error) {
    console.error("MCP client error:", error);
  } finally {
    // 4. Close the connection
    await client.close();
    console.log("\nMCP connection closed.");
  }
}

main();
