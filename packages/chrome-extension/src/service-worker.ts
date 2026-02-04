import type { BridgeRequest, BridgeResponse } from "shared";
import { dispatch } from "./handlers.js";

const WS_URL = "ws://127.0.0.1:7890";
const RECONNECT_DELAY = 3_000;
const HEARTBEAT_INTERVAL = 20_000;

let ws: WebSocket | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

function connect(): void {
  if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) {
    return;
  }

  console.log("[cto] Connecting to MCP server...");
  ws = new WebSocket(WS_URL);

  ws.addEventListener("open", () => {
    console.log("[cto] Connected to MCP server");
    startHeartbeat();
  });

  ws.addEventListener("message", async (event) => {
    let request: BridgeRequest;
    try {
      request = JSON.parse(typeof event.data === "string" ? event.data : await (event.data as Blob).text());
    } catch {
      console.error("[cto] Failed to parse message");
      return;
    }

    let response: BridgeResponse;
    try {
      const data = await dispatch(request.command, request.params);
      response = { id: request.id, success: true, data };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[cto] Handler error for ${request.command}:`, message);
      response = { id: request.id, success: false, error: message };
    }

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(response));
    }
  });

  ws.addEventListener("close", () => {
    console.log("[cto] Disconnected from MCP server, reconnecting...");
    cleanup();
    setTimeout(connect, RECONNECT_DELAY);
  });

  ws.addEventListener("error", (err) => {
    console.error("[cto] WebSocket error:", err);
  });
}

function startHeartbeat(): void {
  stopHeartbeat();
  heartbeatTimer = setInterval(() => {
    // Sending a small message keeps the service worker alive
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "ping" }));
    }
  }, HEARTBEAT_INTERVAL);
}

function stopHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function cleanup(): void {
  stopHeartbeat();
  ws = null;
}

// Start connection on service worker load
connect();
