
import "dotenv/config";
import express from "express";

import {
  initializeAgentService,
  createConversation,
  sendMessage,
  extractOrderDetails,
} from "./agent/gemini-agent.js";

import {
  prepareOrder,
  confirmPendingOrder,
  discardPendingOrder,
  type OrderItemInput,
} from "./services/order-service.js";

const app = express();

interface ConversationDraft {
  draftId: string;
  fingerprint: string;
  createdAt: number;
  draft: ReturnType<typeof prepareOrder>;
}

const conversationDrafts = new Map<string, ConversationDraft>();
const draftConversations = new Map<string, string>();

const DRAFT_EXPIRY = 10 * 60 * 1000;

const PORT = Number(process.env.PORT) || 3000;

// Middleware
app.use(express.json());

app.use(express.static("public"));

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "VillaConcierge API is running",
  });
});

// Chat endpoint
// Chat endpoint
app.post("/api/chat", async (req, res) => {
  const { message, conversationId } = req.body ?? {};

  if (
    typeof message !== "string" ||
    message.trim().length === 0
  ) {
    return res.status(400).json({
      success: false,
      error: "Message is required",
    });
  }

  if (
    conversationId !== undefined &&
    typeof conversationId !== "string"
  ) {
    return res.status(400).json({
      success: false,
      error: "Invalid conversation ID",
    });
  }

  try {
    const activeConversationId =
      conversationId ?? await createConversation();

    const reply = await sendMessage(
      activeConversationId,
      message.trim()
    );

    const extracted = await extractOrderDetails(
      activeConversationId
    );

    let draft = null;

    if (extracted.orderState === "ready") {
      const fingerprint = JSON.stringify({
        customerName: extracted.customerName,
        roomNumber: extracted.roomNumber,
        items: extracted.items,
      });

      const existingDraft = conversationDrafts.get(
        activeConversationId
      );

      const canReuseDraft =
        existingDraft &&
        existingDraft.fingerprint === fingerprint &&
        Date.now() - existingDraft.createdAt <= DRAFT_EXPIRY;

      if (canReuseDraft) {
        draft = existingDraft.draft;

      } else {
        // Remove an older unconfirmed draft if one exists
        if (existingDraft) {
          discardPendingOrder(existingDraft.draftId);
          draftConversations.delete(existingDraft.draftId);
          conversationDrafts.delete(activeConversationId);
        }

        const preparedDraft = prepareOrder(
          extracted.customerName,
          extracted.roomNumber,
          extracted.items as OrderItemInput[]
        );

        draft = preparedDraft;

        conversationDrafts.set(activeConversationId, {
          draftId: preparedDraft.draftId,
          fingerprint,
          createdAt: Date.now(),
          draft: preparedDraft,
        });

        draftConversations.set(
          preparedDraft.draftId,
          activeConversationId
        );
      }

    } else {
      // Incomplete request: discard any previous draft
      const existingDraft = conversationDrafts.get(
        activeConversationId
      );

      if (existingDraft) {
        discardPendingOrder(existingDraft.draftId);
        draftConversations.delete(existingDraft.draftId);
        conversationDrafts.delete(activeConversationId);
      }
    }

    return res.json({
      success: true,
      conversationId: activeConversationId,
      reply,
      orderState: extracted.orderState,
      draft,
    });

  } catch (error) {
    console.error("Chat API error:", error);

    return res.status(500).json({
      success: false,
      error: "Unable to process your message",
    });
  }
});

// Prepare an order without saving it
app.post("/api/orders/prepare", (req, res) => {
  const {
    customerName,
    roomNumber,
    items,
  } = req.body ?? {};

  if (
    typeof customerName !== "string" ||
    typeof roomNumber !== "string" ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return res.status(400).json({
      success: false,
      error: "Customer name, room number, and order items are required",
    });
  }

  const validItems = items.every(
    (item: unknown) =>
      typeof item === "object" &&
      item !== null &&
      "itemId" in item &&
      typeof item.itemId === "string" &&
      "quantity" in item &&
      typeof item.quantity === "number"
  );

  if (!validItems) {
    return res.status(400).json({
      success: false,
      error: "Invalid order items",
    });
  }

  try {
    const draft = prepareOrder(
      customerName,
      roomNumber,
      items as OrderItemInput[]
    );

    return res.status(201).json({
      success: true,
      message: "Order prepared. Please review and confirm.",
      draft,
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error instanceof Error
        ? error.message
        : "Unable to prepare order",
    });
  }
});

// Confirm and save a prepared order
app.post("/api/orders/confirm", async (req, res) => {
  const { draftId, confirmed } = req.body ?? {};

  if (
    typeof draftId !== "string" ||
    draftId.trim().length === 0 ||
    confirmed !== true
  ) {
    return res.status(400).json({
      success: false,
      error: "A valid draft ID and explicit confirmation are required",
    });
  }

  try {
    const order = await confirmPendingOrder(
      draftId,
      confirmed
    );

    const conversationId = draftConversations.get(draftId);

    if (conversationId) {
      conversationDrafts.delete(conversationId);
      draftConversations.delete(draftId);
    }

    return res.status(201).json({
      success: true,
      message: "Your order has been successfully placed.",
      order,
    });

  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Unable to confirm order";

    const status =
      message === "Pending order not found or already completed"
        ? 404
        : message === "Pending order has expired"
          ? 410
          : message === "This order is already being confirmed"
            ? 409
            : 500;

    return res.status(status).json({
      success: false,
      error: message,
    });
  }
});

// Start application
async function startServer() {
  try {
    // Connect Gemini agent to MCP before accepting requests
    await initializeAgentService();

    app.listen(PORT, () => {
      console.log(
        `VillaConcierge API running at http://localhost:${PORT}`
      );
    });

  } catch (error) {
    console.error("Failed to start VillaConcierge:", error);
    process.exit(1);
  }
}

startServer();
