import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteMcpMapper } from "@/contexts/notes/transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { NoteDeleteTool } from "./note-delete.tool";

describe("NoteDeleteTool", () => {
  const id = "01890a5d-ac96-774b-bcce-b302099a8057";
  const dispatch = vi.fn().mockResolvedValue({ id });
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new NoteDeleteTool(new NoteMcpMapper()));

  beforeEach(() => vi.clearAllMocks());

  it("advertises the JSON schema of its arguments", () => {
    expect(registry.list()).toEqual([
      expect.objectContaining({
        name: "note-delete",
        inputSchema: expect.objectContaining({
          type: "object",
          required: ["id"],
        }),
      }),
    ]);
  });

  it("dispatches the command and answers its result", async () => {
    await expect(registry.dispatch("note-delete", { id })).resolves.toBe(
      JSON.stringify({ id }),
    );

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteDeleteCommand);
    expect(command).toMatchObject({ noteId: { value: id } });
  });

  it("dispatches nothing on invalid arguments", async () => {
    await expect(registry.dispatch("note-delete", {})).rejects.toThrow(
      InvalidRequestException,
    );
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("answers no field added to the result", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(registry.dispatch("note-delete", { id })).resolves.toBe(
      JSON.stringify({ id }),
    );
  });
});
