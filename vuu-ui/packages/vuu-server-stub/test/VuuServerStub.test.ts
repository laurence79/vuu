import { describe, it, beforeEach, afterEach, expect } from "vitest";
import { VuuServerStub } from "../src/VuuServerStub";

describe("VuuServerStub", () => {
  let stub: VuuServerStub;

  beforeEach(async () => {
    stub = new VuuServerStub();
    await stub.start();
  });

  afterEach(async () => {
    await stub.stop();
  });

  it("should start and stop server", async () => {
    expect(stub.getPort()).toBeDefined();
    expect(stub.getUrl()).toContain("ws://localhost");
  });

  it("should register tables", () => {
    stub.registerTable(
      { module: "SIMUL", table: "instruments" },
      {
        columns: ["ric", "description"],
        dataTypes: ["string", "string"],
        key: "ric",
      },
    );

    const viewport = stub.getViewport("nonexistent");
    expect(viewport).toBeUndefined();
  });

  it("should create viewports", () => {
    stub.registerTable(
      { module: "SIMUL", table: "instruments" },
      {
        columns: ["ric", "description"],
        dataTypes: ["string", "string"],
        key: "ric",
      },
    );

    const viewportId = stub.createViewport({
      table: { module: "SIMUL", table: "instruments" },
      columns: ["ric", "description"],
      range: { from: 0, to: 20 },
    });

    expect(viewportId).toBeDefined();

    const viewport = stub.getViewport(viewportId);
    expect(viewport).toBeDefined();
    expect(viewport?.table.table).toBe("instruments");
    expect(viewport?.columns).toEqual(["ric", "description"]);
  });

  it("should send table rows to viewport", () => {
    stub.registerTable(
      { module: "SIMUL", table: "instruments" },
      {
        columns: ["ric", "description"],
        dataTypes: ["string", "string"],
        key: "ric",
      },
    );

    const viewportId = stub.createViewport({
      table: { module: "SIMUL", table: "instruments" },
      columns: ["ric", "description"],
      range: { from: 0, to: 20 },
    });

    stub.sendTableRows(viewportId, [
      ["VOD.L", "Vodafone"],
      ["BT.L", "BT Group"],
    ]);

    const viewport = stub.getViewport(viewportId);
    expect(viewport?.rows.length).toBe(2);
    expect(viewport?.rows[0]).toEqual(["VOD.L", "Vodafone"]);
  });

  it("should track received messages", async () => {
    // In a real test, you would connect a client and send messages
    // For now, we just verify the API exists
    const messages = stub.getReceivedMessages();
    expect(Array.isArray(messages)).toBe(true);

    stub.clearMessages();
    const messagesAfterClear = stub.getReceivedMessages();
    expect(messagesAfterClear.length).toBe(0);
  });
});

