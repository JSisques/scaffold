import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { CreateNoteTool } from "./create-note.tool";

describe("CreateNoteTool", () => {
  const dispatch = vi.fn().mockResolvedValue({ id: "1" });
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new CreateNoteTool());

  beforeEach(() => vi.clearAllMocks());

  it("advertises the JSON schema of its arguments", () => {
    expect(registry.list()).toEqual([
      expect.objectContaining({
        name: "create-note",
        inputSchema: expect.objectContaining({
          type: "object",
          required: ["title", "content"],
        }),
      }),
    ]);
  });

  it("dispatches the command and answers its result", async () => {
    await expect(
      registry.dispatch("create-note", { title: "t", content: "c" }),
    ).resolves.toBe('{"id":"1"}');
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      title: { value: "t" },
      content: { value: "c" },
    });
  });

  it("dispatches nothing on invalid arguments", async () => {
    await expect(
      registry.dispatch("create-note", { title: 1 }),
    ).rejects.toThrow(InvalidRequestException);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
