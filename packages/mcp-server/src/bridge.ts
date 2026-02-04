import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "node:crypto";
import type { BridgeRequest, BridgeResponse, CommandType, CommandParamMap } from "shared";

const HEARTBEAT_INTERVAL = 20_000;
const REQUEST_TIMEOUT = 15_000;

interface PendingRequest {
  resolve: (response: BridgeResponse) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class ExtensionBridge {
  private wss: WebSocketServer;
  private client: WebSocket | null = null;
  private pending = new Map<string, PendingRequest>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  constructor(port = 7890, host = "127.0.0.1") {
    this.wss = new WebSocketServer({ port, host });

    this.wss.on("connection", (ws) => {
      console.error(`[bridge] Extension connected`);

      // Single-client model: replace old connection
      if (this.client && this.client.readyState === WebSocket.OPEN) {
        console.error(`[bridge] Replacing existing connection`);
        this.client.close();
      }

      this.client = ws;
      this.startHeartbeat(ws);

      ws.on("message", (data) => {
        try {
          const response = JSON.parse(data.toString()) as BridgeResponse;
          const pending = this.pending.get(response.id);
          if (pending) {
            clearTimeout(pending.timer);
            this.pending.delete(response.id);
            pending.resolve(response);
          }
        } catch (err) {
          console.error(`[bridge] Failed to parse message:`, err);
        }
      });

      ws.on("close", () => {
        console.error(`[bridge] Extension disconnected`);
        if (this.client === ws) {
          this.client = null;
          this.stopHeartbeat();
        }
        // Reject all pending requests
        for (const [id, pending] of this.pending) {
          clearTimeout(pending.timer);
          pending.reject(new Error("Extension disconnected"));
          this.pending.delete(id);
        }
      });

      ws.on("error", (err) => {
        console.error(`[bridge] WebSocket error:`, err.message);
      });
    });

    this.wss.on("listening", () => {
      console.error(`[bridge] WebSocket server listening on ${host}:${port}`);
    });
  }

  private startHeartbeat(ws: WebSocket): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, HEARTBEAT_INTERVAL);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  send<C extends CommandType>(
    command: C,
    params: CommandParamMap[C]
  ): Promise<BridgeResponse> {
    return new Promise((resolve, reject) => {
      if (!this.client || this.client.readyState !== WebSocket.OPEN) {
        reject(new Error("Chrome extension is not connected. Make sure the extension is installed and Chrome is running."));
        return;
      }

      const id = randomUUID();
      const request: BridgeRequest<C> = { id, command, params };

      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Request timed out after ${REQUEST_TIMEOUT}ms`));
      }, REQUEST_TIMEOUT);

      this.pending.set(id, { resolve, reject, timer });
      this.client.send(JSON.stringify(request));
    });
  }

  async close(): Promise<void> {
    this.stopHeartbeat();
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error("Bridge shutting down"));
      this.pending.delete(id);
    }
    if (this.client) {
      this.client.close();
      this.client = null;
    }
    return new Promise((resolve) => {
      this.wss.close(() => resolve());
    });
  }
}
