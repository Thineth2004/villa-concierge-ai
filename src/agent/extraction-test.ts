
import {
  initializeAgentService,
  createConversation,
  sendMessage,
  extractOrderDetails,
} from "./gemini-agent.js";

async function runExtractionTest() {
  console.log("Initializing VillaConcierge agent...\n");

  await initializeAgentService();

  const conversationId = await createConversation();

  console.log("Conversation created:", conversationId);

  // Simulate a guest's initial request
  const guestMessage =
    "I'm Test Guest in room 101. I'd like two chicken burgers and one orange juice.";

  console.log("\nGuest:");
  console.log(guestMessage);

  // Let Gemini process the conversation using MCP
  const reply = await sendMessage(
    conversationId,
    guestMessage
  );

  console.log("\nVillaConcierge AI:");
  console.log(reply);

  // Extract structured order information
  console.log("\nExtracting structured order details...\n");

  const orderDetails = await extractOrderDetails(
    conversationId
  );

  console.log("Extracted order details:");
  console.log(JSON.stringify(orderDetails, null, 2));

  console.log("\nExtraction test completed successfully.");
}

runExtractionTest()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Extraction test failed:", error);
    process.exit(1);
  });
