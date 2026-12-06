
// ------------------------------------
// DOM Elements
// ------------------------------------

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatMessages = document.getElementById("chatMessages");
const sendButton = document.getElementById("sendButton");
const orderSummary = document.getElementById("orderSummary");
const confirmButton = document.getElementById("confirmButton");

// ------------------------------------
// Conversation State
// ------------------------------------

// Stores the current Gemini conversation ID.
// Initially, no conversation exists.
// Stores the current Gemini conversation ID.
let conversationId = null;

// Stores the current pending order draft ID.
let currentDraftId = null;


// ------------------------------------
// Display Messages
// ------------------------------------

function addMessage(text, sender) {
    const messageElement = document.createElement("div");

    messageElement.classList.add("message");

    if (sender === "guest") {
        messageElement.classList.add("guest-message");
    } else {
        messageElement.classList.add("assistant-message");
    }

    const contentElement = document.createElement("div");

    contentElement.classList.add("message-content");

    // Use textContent to safely display text.
    contentElement.textContent = text;

    messageElement.appendChild(contentElement);

    chatMessages.appendChild(messageElement);

    // Automatically scroll to the newest message.
    chatMessages.scrollTop = chatMessages.scrollHeight;
}


// ------------------------------------
// Display Order Summary
// ------------------------------------

function renderOrderSummary(draft) {

    // Clear the previous summary.
    orderSummary.replaceChildren();

    // Customer information.
    const customerInfo = document.createElement("p");
    customerInfo.textContent =
        `${draft.customerName} | Room ${draft.roomNumber}`;

    orderSummary.appendChild(customerInfo);

    // Separator.
    const separator = document.createElement("hr");
    orderSummary.appendChild(separator);

    // Display each ordered item.
    draft.items.forEach((item) => {

        const itemElement = document.createElement("div");

        const itemName = document.createElement("strong");
        itemName.textContent =
            `${item.quantity} x ${item.name}`;

        const itemPrice = document.createElement("p");
        itemPrice.textContent =
            `${item.subtotal.toLocaleString()} ${draft.currency}`;

        itemElement.appendChild(itemName);
        itemElement.appendChild(itemPrice);

        orderSummary.appendChild(itemElement);

    });

    // Separator before total.
    const totalSeparator = document.createElement("hr");
    orderSummary.appendChild(totalSeparator);

    // Total amount.
    const totalElement = document.createElement("h3");

    totalElement.textContent =
        `Total: ${draft.total.toLocaleString()} ${draft.currency}`;

    orderSummary.appendChild(totalElement);
}


// ------------------------------------
// Send Message to Backend
// ------------------------------------

async function sendMessage(message) {

    try {
        sendButton.disabled = true;
        sendButton.textContent = "Sending...";

        const response = await fetch("/api/chat", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message: message,
                ...(conversationId
                    ? { conversationId: conversationId }
                    : {})
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || data.error || `Request failed: ${response.status}`
            );
        }

        // Store the conversation ID returned by Express.
        conversationId = data.conversationId;

        // Display Gemini's response.
        addMessage(data.reply, "assistant");

        // Display the order summary returned by our backend.
       if (data.orderState === "ready" && data.draft) {

            currentDraftId = data.draft.draftId;

            renderOrderSummary(data.draft);

            confirmButton.disabled = false;

        } else {

            currentDraftId = null;

            orderSummary.textContent = "No active order yet.";

            confirmButton.disabled = true;

        }

        console.log("Chat API response:", data);

    } catch (error) {

        console.error("Chat error:", error);

        addMessage(
            "I'm sorry, but I couldn't process your request. Please try again.",
            "assistant"
        );

    } finally {

        sendButton.disabled = false;
        sendButton.textContent = "Send";

        messageInput.focus();
    }
}


// ------------------------------------
// Handle Form Submission
// ------------------------------------

chatForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const message = messageInput.value.trim();

    if (!message) {
        return;
    }

    // Display the guest's message immediately.
    addMessage(message, "guest");

    // Clear the input field.
    messageInput.value = "";

    // Send the message to Gemini through Express.
    await sendMessage(message);

});


// ------------------------------------
// Confirm Order
// ------------------------------------

async function confirmOrder() {

    if (!currentDraftId) {
        return;
    }

    try {

        confirmButton.disabled = true;
        confirmButton.textContent = "Processing...";

        const response = await fetch("/api/orders/confirm", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                draftId: currentDraftId,
                confirmed: true
            })

        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || data.error || "Order confirmation failed."
            );
        }

        // Clear the completed draft.
        currentDraftId = null;

        // Display successful confirmation.
        addMessage(
            `Your order has been successfully placed!\n\nOrder ID: ${data.order.id}\nRoom: ${data.order.roomNumber}\nTotal: ${data.order.total.toLocaleString()} ${data.order.currency}`,
            "assistant"
        );

        // Update the order panel.
        orderSummary.replaceChildren();

        const successMessage = document.createElement("p");

        successMessage.textContent =
            `Your order has been confirmed. Order ID: ${data.order.id}`;

        orderSummary.appendChild(successMessage);

        confirmButton.textContent = "Order Confirmed";
        confirmButton.disabled = true;

        console.log("Confirmed order:", data);

    } catch (error) {

        console.error("Confirmation error:", error);

        addMessage(
            `I couldn't confirm your order: ${error.message}. Please try again.`,
            "assistant"
        );

        confirmButton.disabled = false;
        confirmButton.textContent = "Confirm Order";

    }

}


// ------------------------------------
// Confirmation Button Event
// ------------------------------------

confirmButton.addEventListener("click", confirmOrder);
