
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import {
  menu,
  calculateOrder,
} from "../services/order-service.js";

// 1. Create MCP server
const server = new McpServer({
  name: "villa-concierge",
  version: "1.0.0",
});

// TOOL 1: Get available menu
server.registerTool(
  "get_menu",
  {
    description:
      "Get all available hotel food and drink items with their prices",
    inputSchema: z.object({}),
  },
  async () => {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(menu),
        },
      ],
    };
  }
);

// TOOL 2: Calculate order total
server.registerTool(
  "calculate_order_total",
  {
    description:
      "Calculate the total price of selected menu items",
    inputSchema: z.object({
      items: z.array(
        z.object({
          itemId: z.string(),
          quantity: z.number().int().min(1).max(20),
        })
      ).min(1),
    }),
  },
  async ({ items }) => {
    const calculation = calculateOrder(items);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(calculation),
        },
      ],
    };
  }
);

// 2. Start MCP server using standard input/output
serveStdio(() => server);
