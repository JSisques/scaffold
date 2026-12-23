// Needs the migrations applied. Uses the real MCP SDK client.
import { currentExecutionContext } from "@jsisques/ddd-kit/application";
import type { INestApplication } from "@nestjs/common";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { startApp } from "./start-app";

const run = `mcp-${Date.now()}`;

describe("Notes over MCP (e2e)", () => {
  let app: INestApplication;
  let url: string;
  let client: Client;

  beforeAll(async () => {
    app = await startApp();
    url = `${await app.getUrl()}/mcp`.replace("[::1]", "localhost");
    client = new Client({ name: "e2e", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(url), {
        requestInit: { headers: { "x-correlation-id": run } },
      }),
    );
  });

  afterAll(async () => {
    await client.close();
    await app.close();
  });

  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: args });
    const [content] = result.content as { text: string }[];
    return { isError: result.isError, body: JSON.parse(content!.text) };
  };

  it("lists the tools", async () => {
    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name)).toEqual([
      "create-note",
      "find-notes",
    ]);
  });

  it("creates a note and finds it", async () => {
    const created = await call("create-note", { title: run, content: "" });
    expect(created.body).toEqual({ id: expect.any(String) });

    const found = await call("find-notes", {
      filters: [{ field: "title", operator: "in", value: [run] }],
      sorts: [{ field: "createdAt", direction: "desc" }],
    });

    expect(found.body).toMatchObject({ total: 1, page: 1, pageSize: 20 });
    expect(found.body.items[0]).toMatchObject({ id: created.body.id });
  });

  it.each([
    ["create-note", { title: 1 }, "INVALID_REQUEST"],
    ["create-note", { title: "", content: "" }, "INVALID_STRING"],
    ["find-notes", { pagination: { pageSize: 101 } }, "INVALID_PAGE_SIZE"],
    ["find-notes", { pagination: { page: 0 } }, "INVALID_REQUEST"],
  ])("answers an error to %s %j", async (name, args, code) => {
    await expect(call(name, args)).resolves.toMatchObject({
      isError: true,
      body: { code, status: 400 },
    });
  });

  it("runs a tool inside the request context", async () => {
    let correlationId: string | undefined;
    app.get(McpToolRegistry).register({
      name: "context",
      description: "reads the context",
      createMessage: () => {
        correlationId = currentExecutionContext()?.correlationId;
        throw new Error("stop");
      },
    });

    await call("context", {});

    expect(correlationId).toBe(run);
  });

  it("answers 405 to GET", async () => {
    const response = await fetch(url);

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });
});
