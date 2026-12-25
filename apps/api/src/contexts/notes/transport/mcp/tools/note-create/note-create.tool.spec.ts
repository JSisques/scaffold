import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { NoteMcpMapper } from "@/contexts/notes/transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { NoteCreateTool } from "./note-create.tool";

describe("NoteCreateTool", () => {
  const dispatch = vi.fn().mockResolvedValue({ id: "1" });
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new NoteCreateTool(new NoteMcpMapper()));

  beforeEach(() => vi.clearAllMocks());

  it("advertises the JSON schema of its arguments", () => {
    expect(registry.list()).toEqual([
      expect.objectContaining({
        name: "note-create",
        inputSchema: expect.objectContaining({
          type: "object",
          required: ["title", "content"],
        }),
      }),
    ]);
  });

  it("dispatches the command and answers its result", async () => {
    await expect(
      registry.dispatch("note-create", { title: "t", content: "c" }),
    ).resolves.toBe('{"id":"1"}');
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      title: { value: "t" },
      content: { value: "c" },
    });
  });

  it("dispatches nothing on invalid arguments", async () => {
    await expect(
      registry.dispatch("note-create", { title: 1 }),
    ).rejects.toThrow(InvalidRequestException);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("answers no field added to the result", async () => {
    dispatch.mockResolvedValueOnce({ id: "1", secret: "s" });

    await expect(
      registry.dispatch("note-create", { title: "t", content: "c" }),
    ).resolves.toBe('{"id":"1"}');
  });
});
