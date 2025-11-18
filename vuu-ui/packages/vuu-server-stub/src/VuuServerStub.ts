import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { createServer } from "http";
import type {
  VuuClientMessage,
  VuuServerMessage,
  VuuTable,
  VuuDataRow,
  ServerToClientTableRows,
  VuuRow,
} from "@vuu-ui/vuu-protocol-types";
import { TableRegistry } from "./TableRegistry";
import { SessionManager } from "./SessionManager";
import { ViewportManager } from "./ViewportManager";
import { MessageHandler } from "./MessageHandler";
import type {
  TableMetadata,
  ViewportState,
  SessionState,
  ViewportConfig,
} from "./types";

export class VuuServerStub {
  private httpServer?: Server;
  private wss?: WebSocketServer;
  private port?: number;
  private tableRegistry: TableRegistry;
  private sessionManager: SessionManager;
  private viewportManager: ViewportManager;
  private messageHandler?: MessageHandler;
  private clients = new Map<string, WebSocket>();
  private heartbeatInterval?: NodeJS.Timeout;

  constructor() {
    this.tableRegistry = new TableRegistry();
    this.sessionManager = new SessionManager();
    this.viewportManager = new ViewportManager();
  }

  async start(port?: number): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.httpServer = createServer();
        this.wss = new WebSocketServer({
          server: this.httpServer,
          path: "/websocket",
        });

        this.wss.on("connection", (ws: WebSocket, _req: unknown) => {
          this.handleConnection(ws);
        });

        this.httpServer.listen(port || 0, () => {
          const address = this.httpServer?.address();
          if (address && typeof address === "object") {
            this.port = address.port;
          } else if (typeof address === "number") {
            this.port = address;
          } else {
            reject(new Error("Failed to get server port"));
            return;
          }

          this.messageHandler = new MessageHandler(
            this.tableRegistry,
            this.sessionManager,
            this.viewportManager,
            (message, sessionId) => {
              this.sendToClient(sessionId, message);
            },
          );

          // Start heartbeat
          this.startHeartbeat();

          resolve();
        });

        this.httpServer.on("error", (error) => {
          reject(error);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.heartbeatInterval) {
        clearInterval(this.heartbeatInterval);
        this.heartbeatInterval = undefined;
      }

      // Close all client connections
      for (const ws of this.clients.values()) {
        ws.close();
      }
      this.clients.clear();

      // Close WebSocket server
      if (this.wss) {
        this.wss.close(() => {
          // Close HTTP server
          if (this.httpServer) {
            this.httpServer.close(() => {
              this.httpServer = undefined;
              this.wss = undefined;
              this.port = undefined;
              resolve();
            });
          } else {
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }

  getPort(): number | undefined {
    return this.port;
  }

  getUrl(): string {
    if (!this.port) {
      throw new Error("Server not started");
    }
    return `ws://localhost:${this.port}/websocket`;
  }

  registerTable(table: VuuTable, metadata: TableMetadata): void {
    this.tableRegistry.registerTable(table, metadata);
  }

  createViewport(config: ViewportConfig): string {
    // Create a temporary session if needed for viewport creation
    const sessions = this.sessionManager.getAllSessions();
    let sessionId: string;
    if (sessions.length === 0) {
      const session = this.sessionManager.createSession("test-token", "test-user");
      sessionId = session.sessionId;
    } else {
      sessionId = sessions[0].sessionId;
    }

    const viewport = this.viewportManager.createViewport(sessionId, config);
    const session = this.sessionManager.getSession(sessionId);
    if (session) {
      session.viewports.set(viewport.viewportId, viewport);
    }
    return viewport.viewportId;
  }

  sendTableRows(viewportId: string, rows: VuuDataRow[]): void {
    const viewport = this.viewportManager.getViewport(viewportId);
    if (!viewport) {
      throw new Error(`Viewport ${viewportId} not found`);
    }

    // Convert data rows to VuuRow format
    const vuuRows: VuuRow[] = rows.map((row, index) => {
      // Assume first column is the key
      const rowKey = String(row[0] || `row-${index}`);
      return {
        data: row,
        rowIndex: index,
        rowKey,
        sel: viewport.selectedRows.has(rowKey) ? 1 : 0,
        ts: Date.now(),
        updateType: "U" as const,
        viewPortId: viewportId,
        vpSize: rows.length,
        vpVersion: "1",
      };
    });

    // Find session that owns this viewport
    const sessions = this.sessionManager.getAllSessions();
    let targetSessionId: string | undefined;
    for (const session of sessions) {
      if (session.viewports.has(viewportId)) {
        targetSessionId = session.sessionId;
        break;
      }
    }

    if (targetSessionId) {
      const message: ServerToClientTableRows = {
        type: "TABLE_ROW",
        batch: "batch-1",
        isLast: true,
        rows: vuuRows,
        timeStamp: Date.now(),
      };

      this.sendToClient(targetSessionId, {
        body: message,
        module: "CORE",
        requestId: "",
        sessionId: targetSessionId,
        token: "test-token",
        user: "test-user",
      });
    }

    // Update viewport rows
    this.viewportManager.setViewportRows(viewportId, rows);
  }

  getViewport(viewportId: string): ViewportState | undefined {
    return this.viewportManager.getViewport(viewportId);
  }

  getSession(sessionId: string): SessionState | undefined {
    return this.sessionManager.getSession(sessionId);
  }

  getReceivedMessages() {
    return this.messageHandler?.getReceivedMessages() || [];
  }

  clearMessages(): void {
    this.messageHandler?.clearMessages();
  }

  sendToClient(sessionId: string, message: VuuServerMessage): void {
    // Find client by session ID
    // In a real implementation, we'd track session -> client mapping
    // For now, send to all clients (stub behavior)
    if (this.clients.size === 0) {
      return;
    }

    const messageStr = JSON.stringify(message);
    for (const ws of this.clients.values()) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
      }
    }
  }

  private handleConnection(ws: WebSocket): void {
    const clientId = `client-${Date.now()}-${Math.random()}`;
    this.clients.set(clientId, ws);

    ws.on("message", (data: Buffer) => {
      try {
        const message: VuuClientMessage = JSON.parse(data.toString());
        const sessionId = message.sessionId;

        if (this.messageHandler) {
          this.messageHandler.handleMessage(message, sessionId);
        }
      } catch (error) {
        console.error("Error parsing message:", error);
      }
    });

    ws.on("close", () => {
      this.clients.delete(clientId);
    });

    ws.on("error", (error: Error) => {
      console.error("WebSocket error:", error);
      this.clients.delete(clientId);
    });
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      const sessions = this.sessionManager.getAllSessions();
      for (const session of sessions) {
        this.sendToClient(session.sessionId, {
          body: {
            type: "HB",
            ts: Date.now(),
          },
          module: "CORE",
          requestId: "",
          sessionId: session.sessionId,
          token: session.token,
          user: session.user,
        });
      }
    }, 30000); // 30 seconds
  }
}

