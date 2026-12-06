import {
  readFile,
  writeFile,
  mkdir,
} from "node:fs/promises";

import path from "node:path";
import { randomUUID } from "node:crypto";

// 1. Trusted hotel menu
export const menu = [
  { id: "FI-001", name: "Chicken Burger", price: 1200, currency: "LKR" },
  { id: "FI-002", name: "Cheese Pizza", price: 1800, currency: "LKR" },
  { id: "FI-003", name: "Fried Rice", price: 1000, currency: "LKR" },
  { id: "FI-004", name: "Orange Juice", price: 400, currency: "LKR" },
  { id: "FI-005", name: "Coffee", price: 300, currency: "LKR" },
];

export interface OrderItemInput {
  itemId: string;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  roomNumber: string;
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
  total: number;
  currency: string;
  status: string;
  createdAt: string;
}

interface PendingOrder {
  id: string;
  customerName: string;
  roomNumber: string;
  items: OrderItemInput[];
  createdAt: number;
  status: "pending" | "confirming";
}

// Temporary storage for unconfirmed orders
const pendingOrders = new Map<string, PendingOrder>();

const PENDING_ORDER_EXPIRY = 10 * 60 * 1000;

// 2. Order storage
const dataDirectory = path.resolve("data");
const ordersFile = path.join(dataDirectory, "orders.json");

// 3. Calculate order total
export function calculateOrder(items: OrderItemInput[]) {
  let total = 0;

  const breakdown = items.map((orderItem) => {
    const product = menu.find(
      (item) => item.id === orderItem.itemId
    );

    if (!product) {
      throw new Error(`Unknown menu item: ${orderItem.itemId}`);
    }

    if (
      !Number.isInteger(orderItem.quantity) ||
      orderItem.quantity < 1 ||
      orderItem.quantity > 20
    ) {
      throw new Error("Quantity must be between 1 and 20");
    }

    const subtotal = product.price * orderItem.quantity;
    total += subtotal;

    return {
      name: product.name,
      quantity: orderItem.quantity,
      unitPrice: product.price,
      subtotal,
    };
  });

  return {
    items: breakdown,
    total,
    currency: "LKR",
  };
}

// 4. Save confirmed order
export async function submitOrder(
  customerName: string,
  roomNumber: string,
  items: OrderItemInput[]
) {
  const calculation = calculateOrder(items);

  const order: OrderRecord = {
    id: `ORD-${randomUUID()}`,
    customerName,
    roomNumber,
    items: calculation.items,
    total: calculation.total,
    currency: calculation.currency,
    status: "Pending",
    createdAt: new Date().toISOString(),
  };

  await mkdir(dataDirectory, { recursive: true });

  let orders: OrderRecord[] = [];

  try {
    const existingData = await readFile(ordersFile, "utf-8");
    orders = JSON.parse(existingData) as OrderRecord[];

    if (!Array.isArray(orders)) {
      throw new Error("Order storage must contain a JSON array");
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  orders.push(order);

  await writeFile(
    ordersFile,
    JSON.stringify(orders, null, 2)
  );

  return order;
}

// 5. Prepare an order without saving it
export function prepareOrder(
  customerName: string,
  roomNumber: string,
  items: OrderItemInput[]
) {
  if (!customerName.trim()) {
    throw new Error("Customer name is required");
  }

  if (!roomNumber.trim()) {
    throw new Error("Room number is required");
  }

  if (!items.length) {
    throw new Error("At least one order item is required");
  }

  // Validate items and calculate trusted prices
  const calculation = calculateOrder(items);

  const draft: PendingOrder = {
    id: randomUUID(),
    customerName: customerName.trim(),
    roomNumber: roomNumber.trim(),
    items: items.map((item) => ({ ...item })),
    createdAt: Date.now(),
    status: "pending",
  };

  pendingOrders.set(draft.id, draft);

  return {
    draftId: draft.id,
    customerName: draft.customerName,
    roomNumber: draft.roomNumber,
    items: calculation.items,
    total: calculation.total,
    currency: calculation.currency,
    expiresInMinutes: 10,
  };
}

// 6. Confirm and save a pending order
export async function confirmPendingOrder(
  draftId: string,
  confirmed: boolean
) {
  if (confirmed !== true) {
    throw new Error("Explicit order confirmation is required");
  }

  const draft = pendingOrders.get(draftId);

  if (!draft) {
    throw new Error("Pending order not found or already completed");
  }

  // Check whether the draft has expired
  if (Date.now() - draft.createdAt > PENDING_ORDER_EXPIRY) {
    pendingOrders.delete(draftId);
    throw new Error("Pending order has expired");
  }

  if (draft.status === "confirming") {
    throw new Error("This order is already being confirmed");
  }

  draft.status = "confirming";

  try {
    const order = await submitOrder(
      draft.customerName,
      draft.roomNumber,
      draft.items
    );

    pendingOrders.delete(draftId);

    return order;

  } catch (error) {
    draft.status = "pending";
    throw error;
  }
}

// 7. Discard an unconfirmed order draft
export function discardPendingOrder(draftId: string) {
  const draft = pendingOrders.get(draftId);

  if (!draft || draft.status !== "pending") {
    return false;
  }

  pendingOrders.delete(draftId);

  return true;
}
