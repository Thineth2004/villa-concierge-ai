
# VillaConcierge AI - Architecture

## Overview

VillaConcierge AI uses Google Gemini as its AI model
and MCP to provide standardized access to hotel
ordering functionality.

## Data Flow

1. Customer sends a message through the chat interface.
2. Express receives the request.
3. Gemini interprets the customer's intent.
4. The agent harness selects an appropriate tool.
5. The MCP client invokes the MCP server.
6. The MCP server executes the requested operation.
7. The result is returned to Gemini.
8. The assistant responds to the customer.

## MCP Tools

- get_menu
- calculate_order_total
- submit_order

## Automation

n8n will receive notifications when a customer
successfully submits an order.

## Security

- API keys remain server-side.
- Order prices are calculated by backend code.
- Customer confirmation is required before submission.
