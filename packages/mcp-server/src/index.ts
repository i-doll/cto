#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ExtensionBridge } from "./bridge.js";
import { registerTools } from "./tools.js";

const bridge = new ExtensionBridge();

const server = new McpServer({
  name: "cto",
  version: "1.0.0",
});

registerTools(server, bridge);

const transport = new StdioServerTransport();

async function main() {
  await server.connect(transport);
  console.error("[cto] MCP server running on stdio");
}

process.on("SIGINT", async () => {
  console.error("[cto] Shutting down...");
  await bridge.close();
  await server.close();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.error("[cto] Shutting down...");
  await bridge.close();
  await server.close();
  process.exit(0);
});

main().catch((err) => {
  console.error("[cto] Fatal error:", err);
  process.exit(1);
});
