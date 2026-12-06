
import "dotenv/config";

import { GoogleGenAI, mcpToTool } from "@google/genai";
import { Client as McpClient } from
  "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from
  "@modelcontextprotocol/sdk/client/stdio.js";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing from .env");
}

const ai = new GoogleGenAI({ apiKey });

const mcpClient = new McpClient({
  name: "villa-concierge-confirmation-client",
  version: "1.0.0",
});

const transport = new StdioClientTransport({
  command: "node",
  args: ["--import", "tsx", "src/mcp/server.ts"],
});

async function main() {
  try {
    // 1. Connect to the MCP server
    await mcpClient.connect(transport);

    console.log("Connected to MCP server.");

    // 2. Create a Gemini chat with MCP tools
    const chat = await ai.chats.create({
      model: process.env.GEMINI_MODEL ?? "gemini-3.8-flash",
      config: {
        systemInstruction: `
          You are VillaConcierge, a professional hotel food ordering assistant.

          Rules:
          1. Use get_menu to retrieve actual menu information.
          2. Use calculate_order_total to calculate prices.
          3. Never invent menu items, IDs, or prices.
          4. All prices are in LKR.
          5. Show an order summary before submission.
          6. Never call submit_order before the guest explicitly confirms.
          7. After confirmation, use submit_order with the guest's
             actual name, room number, items, and confirmed: true.
          8. Only tell the guest an order was saved if the tool
             successfully confirms it.
          9. Be friendly and professional.
        `,
        tools: [mcpToTool(mcpClient)],
      },
    });

    // 3. First customer message
    console.log("\nGuest:");
    console.log(
      "I'm Test Guest in room 101. I'd like two chicken burgers and one orange juice."
    );

    const firstResponse = await chat.sendMessage({
      message:
        "I'm Test Guest in room 101. I'd like two chicken burgers and one orange juice.",
    });

    console.log("\nVillaConcierge AI:");
    console.log(firstResponse.text);

    // 4. Second customer message: explicit confirmation
    console.log("\nGuest:");
    console.log("Yes, please place my order.");

    const secondResponse = await chat.sendMessage({
      message: "Yes, please place my order.",
    });

    console.log("\nVillaConcierge AI:");
    console.log(secondResponse.text);

  } catch (error) {
    console.error("Confirmation test error:", error);
  } finally {
    await mcpClient.close();
    console.log("\nMCP connection closed.");
  }
}

main();
