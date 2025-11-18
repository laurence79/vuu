# @vuu-ui/vuu-server-stub

A WebSocket server stub for testing vuu-ui applications. This package provides a JavaScript/TypeScript implementation of the vuu server protocol, allowing you to test your vuu-ui components without requiring the full Scala/Java vuu server.

## Installation

```bash
npm install --save-dev @vuu-ui/vuu-server-stub
```

## Features

- Full protocol support - implements all message types from `@vuu-ui/vuu-protocol-types`
- Test framework agnostic - works with Vitest, Playwright, Jest, and other testing frameworks
- Standalone WebSocket server - runs on a configurable port
- Arrangement API - easily set up test scenarios
- Assertion API - verify messages sent and received

## Quick Start

### Basic Usage with Vitest

```typescript
import { describe, it, beforeEach, afterEach, expect } from "vitest";
import { VuuServerStub } from "@vuu-ui/vuu-server-stub";

describe("My Component Test", () => {
  let stub: VuuServerStub;

  beforeEach(async () => {
    stub = new VuuServerStub();
    await stub.start(); // Uses random available port
  });

  afterEach(async () => {
    await stub.stop();
  });

  it("should connect and create viewport", async () => {
    // Arrange: Register table
    stub.registerTable(
      { module: "SIMUL", table: "instruments" },
      {
        columns: ["ric", "description", "currency"],
        dataTypes: ["string", "string", "string"],
        key: "ric"
      }
    );

    // Your test code connects to stub.getUrl()
    // ... component under test connects ...

    // Assert: Check messages received
    const messages = stub.getReceivedMessages();
    const loginMessage = messages.find(m => m.message.body.type === "LOGIN");
    expect(loginMessage).toBeDefined();
  });
});
```

### Usage with Playwright

```typescript
import { test, expect } from "@playwright/test";
import { VuuServerStub } from "@vuu-ui/vuu-server-stub";

test("component integration test", async ({ page }) => {
  const stub = new VuuServerStub();
  await stub.start();
  
  try {
    stub.registerTable(
      { module: "SIMUL", table: "instruments" },
      { 
        columns: ["ric", "description"], 
        dataTypes: ["string", "string"],
        key: "ric" 
      }
    );

    // Navigate to page that uses stub.getUrl()
    await page.goto(`http://localhost:3000?wsUrl=${stub.getUrl()}`);
    
    // ... test interactions ...
    
    const messages = stub.getReceivedMessages();
    expect(messages.length).toBeGreaterThan(0);
  } finally {
    await stub.stop();
  }
});
```

## API Reference

### VuuServerStub

#### Methods

##### `start(port?: number): Promise<void>`

Starts the WebSocket server. If no port is specified, a random available port is used.

```typescript
await stub.start(); // Random port
await stub.start(8090); // Specific port
```

##### `stop(): Promise<void>`

Stops the server and closes all connections.

```typescript
await stub.stop();
```

##### `getPort(): number | undefined`

Returns the port the server is running on.

```typescript
const port = stub.getPort();
```

##### `getUrl(): string`

Returns the WebSocket URL for connecting to the server.

```typescript
const url = stub.getUrl(); // e.g., "ws://localhost:8090/websocket"
```

##### `registerTable(table: VuuTable, metadata: TableMetadata): void`

Registers a table that can be used in tests.

```typescript
stub.registerTable(
  { module: "SIMUL", table: "instruments" },
  {
    columns: ["ric", "description", "currency"],
    dataTypes: ["string", "string", "string"],
    key: "ric"
  }
);
```

##### `createViewport(config: ViewportConfig): string`

Creates a viewport and returns its ID. Useful for setting up test data.

```typescript
const viewportId = stub.createViewport({
  table: { module: "SIMUL", table: "instruments" },
  columns: ["ric", "description"],
  range: { from: 0, to: 20 }
});
```

##### `sendTableRows(viewportId: string, rows: VuuDataRow[]): void`

Sends table rows to a viewport. This simulates the server sending data to the client.

```typescript
stub.sendTableRows(viewportId, [
  ["VOD.L", "Vodafone"],
  ["BT.L", "BT Group"]
]);
```

##### `getViewport(viewportId: string): ViewportState | undefined`

Gets the current state of a viewport.

```typescript
const viewport = stub.getViewport(viewportId);
console.log(viewport?.rows.length);
```

##### `getSession(sessionId: string): SessionState | undefined`

Gets the current state of a session.

```typescript
const session = stub.getSession(sessionId);
```

##### `getReceivedMessages(): ReceivedMessage[]`

Gets all messages received from clients. Useful for assertions.

```typescript
const messages = stub.getReceivedMessages();
const createVpMessage = messages.find(
  m => m.message.body.type === "CREATE_VP"
);
```

##### `clearMessages(): void`

Clears the message history.

```typescript
stub.clearMessages();
```

##### `sendToClient(sessionId: string, message: VuuServerMessage): void`

Sends a message to a specific client session.

```typescript
stub.sendToClient(sessionId, {
  body: { type: "TABLE_ROW", /* ... */ },
  module: "CORE",
  requestId: "",
  sessionId,
  token: "token",
  user: "user"
});
```

## Protocol Support

The stub implements the full vuu protocol, including:

- **Authentication & Session**: AUTH, LOGIN
- **Metadata**: GET_TABLE_LIST, GET_TABLE_META, GET_VIEW_PORT_MENUS, GET_VP_VISUAL_LINKS
- **Viewport Operations**: CREATE_VP, CHANGE_VP, CHANGE_VP_RANGE, REMOVE_VP, DISABLE_VP, ENABLE_VP
- **Data**: TABLE_ROW messages
- **Selection**: SELECT_ROW, DESELECT_ROW, SELECT_ALL, DESELECT_ALL, etc.
- **RPC**: RPC_REQUEST, Menu RPC, Edit RPC
- **Visual Links**: CREATE_VISUAL_LINK, REMOVE_VISUAL_LINK
- **Tree Operations**: OPEN_TREE_NODE, CLOSE_TREE_NODE
- **Heartbeat**: HB, HB_RESP

## Examples

### Testing a Data Table Component

```typescript
import { describe, it, beforeEach, afterEach, expect } from "vitest";
import { VuuServerStub } from "@vuu-ui/vuu-server-stub";

describe("DataTable Component", () => {
  let stub: VuuServerStub;

  beforeEach(async () => {
    stub = new VuuServerStub();
    await stub.start();
    
    stub.registerTable(
      { module: "SIMUL", table: "orders" },
      {
        columns: ["orderId", "symbol", "quantity", "price"],
        dataTypes: ["string", "string", "long", "double"],
        key: "orderId"
      }
    );
  });

  afterEach(async () => {
    await stub.stop();
  });

  it("should display table data", async () => {
    const viewportId = stub.createViewport({
      table: { module: "SIMUL", table: "orders" },
      columns: ["orderId", "symbol", "quantity", "price"],
      range: { from: 0, to: 10 }
    });

    stub.sendTableRows(viewportId, [
      ["ORD-001", "VOD.L", 1000, 150.5],
      ["ORD-002", "BT.L", 500, 200.0]
    ]);

    // Your component should now display the data
    // Add your assertions here
  });
});
```

### Testing Viewport Range Changes

```typescript
it("should handle range changes", async () => {
  const viewportId = stub.createViewport({
    table: { module: "SIMUL", table: "instruments" },
    columns: ["ric", "description"],
    range: { from: 0, to: 20 }
  });

  // Simulate client requesting different range
  // The stub will handle CHANGE_VP_RANGE messages automatically

  const messages = stub.getReceivedMessages();
  const rangeMessages = messages.filter(
    m => m.message.body.type === "CHANGE_VP_RANGE"
  );
  
  expect(rangeMessages.length).toBeGreaterThan(0);
});
```

## TypeScript Support

This package is written in TypeScript and includes full type definitions. All types from `@vuu-ui/vuu-protocol-types` are used, ensuring type safety in your tests.

## License

Apache-2.0

