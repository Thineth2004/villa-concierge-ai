
import "dotenv/config";

import { GoogleGenAI, mcpToTool } from "@google/genai";

import { Client as McpClient } from
  "@modelcontextprotocol/sdk/client/index.js";

import { StdioClientTransport } from
  "@modelcontextprotocol/sdk/client/stdio.js";

// 1. Check the Gemini API key
const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing from .env");
}

// 2. Initialize Gemini
const ai = new GoogleGenAI({
  apiKey,
});

// 3. Create the MCP client
const mcpClient = new McpClient({
  name: "villa-concierge-gemini-client",
  version: "1.0.0",
});

// 4. Configure how the client launches the MCP server
const transport = new StdioClientTransport({
  command: "node",
  args: ["--import", "tsx", "src/mcp/server.ts"],
});

async function main() {
  try {
    // 5. Connect to the MCP server
    await mcpClient.connect(transport);

    // Convert the MCP client into a Gemini-compatible callable tool
    const callableMcpTool = await mcpToTool(mcpClient);

    console.log("Connected to MCP server.");

    // 6. Ask Gemini to use the MCP tools
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL ?? "gemini-3.8-flash",
      //contents: "Show me the complete hotel food menu with prices.",
      contents: `
        A guest wants to order:
        - 2 Chicken Burgers
        - 1 Orange Juice

        First, retrieve the menu to identify the correct item IDs.
        Then use calculate_order_total to calculate the order total.

        Do not submit or save the order.
        Explain the item breakdown and final total to the guest.
        `,
      config: {
          systemInstruction: `
            You are VillaConcierge, a hotel food ordering assistant.

            Important rules:
            1. Always use the MCP tools to retrieve menu information.
            2. Never invent menu items, prices, item IDs, or currency.
            3. All menu prices are in Sri Lankan Rupees (LKR).
            4. Display prices using LKR, never USD or other currencies.
            5. Use the exact information returned by the MCP tools.
            6. Be friendly and professional.
        `,
        tools: [callableMcpTool],
      },
    });

    // 7. Display Gemini's response
    console.log("\nVillaConcierge AI:");

    const parts = response.candidates?.[0]?.content?.parts ?? [];

    const textParts = parts
    .filter((part) => typeof part.text === "string")
    .map((part) => part.text);

    if (textParts.length > 0) {
    console.log(textParts.join("\n"));
    } else {
    console.log("No text response was returned.");
    console.log("Response parts:", parts);
    }


  } catch (error) {
    console.error("Gemini agent error:", error);
  } finally {
    await mcpClient.close();
    console.log("\nMCP connection closed.");
  }
}

main();
