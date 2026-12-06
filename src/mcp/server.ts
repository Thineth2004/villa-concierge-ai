
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

// 1. Hotel menu (our trusted source of prices)
const menu = [
  
  { id: "FI-001", name: "Chicken Burger", price: 1200, currency: "LKR", },
  { id: "FI-002", name: "Cheese Pizza", price: 1800, currency: "LKR", },
  { id: "FI-003", name: "Fried Rice", price: 1000, currency: "LKR", },
  { id: "FI-004", name: "Orange Juice", price: 400, currency: "LKR", },
  { id: "FI-005", name: "Coffee", price: 300, currency: "LKR", }
];

// 2. Order storage location
const dataDirectory = path.resolve("data");
const ordersFile = path.join(dataDirectory, "orders.json");

async function saveOrder(order: object) {
  await mkdir(dataDirectory, { recursive: true });

  let orders = [];

  try {
    const existingData = await readFile(ordersFile, "utf-8");
    orders = JSON.parse(existingData);
  } catch {
    orders = [];
  }

  orders.push(order);

  await writeFile(
    ordersFile,
    JSON.stringify(orders, null, 2)
  );
}

// 3. Create MCP server
const server = new McpServer({
  name: "villa-concierge",
  version: "1.0.0"
});

// TOOL 1: Get available menu
server.registerTool(
  "get_menu",
  {
    description: "Get all available hotel food and drink items with their prices",
    inputSchema: z.object({})
  },
  async () => {
    const publicMenu = menu.map(({ id: _ignoredId, ...rest }) => rest);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(publicMenu)
        }
      ]
    };
  }
);

// TOOL 2: Calculate order total
server.registerTool(
  "calculate_order_total",
  {
    description: "Calculate the total price of selected menu items",
    inputSchema: z.object({
      items: z.array(
        z.object({
          itemId: z.string(),
          quantity: z.number().int().min(1).max(20)
        })
      ).min(1)
    })
  },
  async ({ items }) => {
    let total = 0;

    const breakdown = items.map((orderItem) => {
      const product = menu.find(
        (item) => item.id === orderItem.itemId
      );

      if (!product) {
        throw new Error(`Unknown menu item: ${orderItem.itemId}`);
      }

      const subtotal = product.price * orderItem.quantity;
      total += subtotal;

      return {
        name: product.name,
        quantity: orderItem.quantity,
        unitPrice: product.price,
        subtotal
      };
    });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            items: breakdown,
            total,
            currency: "LKR"
          })
        }
      ]
    };
  }
);

// TOOL 3: Submit confirmed order
server.registerTool(
  "submit_order",
  {
    description: "Save a customer order after the customer has explicitly confirmed it",
    inputSchema: z.object({
      customerName: z.string().min(1),
      roomNumber: z.string().min(1),
      items: z.array(
        z.object({
          itemId: z.string(),
          quantity: z.number().int().min(1).max(20)
        })
      ).min(1),
      confirmed: z.literal(true)
    })
  },
  async ({ customerName, roomNumber, items }) => {
    let total = 0;

    const orderItems = items.map((orderItem) => {
      const product = menu.find(
        (item) => item.id === orderItem.itemId
      );

      if (!product) {
        throw new Error(`Unknown menu item: ${orderItem.itemId}`);
      }

      const subtotal = product.price * orderItem.quantity;
      total += subtotal;

      return {
        name: product.name,
        quantity: orderItem.quantity,
        unitPrice: product.price,
        subtotal
      };
    });

    const order = {
      id: `ORD-${Date.now()}`,
      customerName,
      roomNumber,
      items: orderItems,
      total,
      currency: "LKR",
      status: "Pending",
      createdAt: new Date().toISOString()
    };

    await saveOrder(order);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            success: true,
            message: "Order successfully saved",
            order
          })
        }
      ]
    };
  }
);

// 4. Start MCP server using standard input/output
serveStdio(() => server);
