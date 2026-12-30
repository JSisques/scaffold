import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { Criteria } from "@jsisques/ddd-kit/domain";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NoteResolver } from "./note.resolver";

describe("NoteResolver", () => {
  const id = "01890a5d-ac96-774b-bcce-b302099a8057";
  const dispatch = vi.fn().mockResolvedValue({ id: "1" });
  const ask = vi.fn().mockResolvedValue("page");
  const resolver = new NoteResolver(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
  );

  beforeEach(() => vi.clearAllMocks());

  it("dispatches the input", async () => {
    await expect(
      resolver.createNote({ title: "t", content: "c" }),
    ).resolves.toEqual({ id: "1" });
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      title: { value: "t" },
      content: { value: "c" },
    });
  });

  it("asks with the criteria of the arguments", async () => {
    const criteria = new Criteria();

    await expect(resolver.notes(criteria)).resolves.toBe("page");

    expect(ask.mock.calls[0]![0].criteria).toBe(criteria);
  });

  it("dispatches the update", async () => {
    await resolver.updateNote({ id, title: "t" });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteUpdateCommand);
    expect(command).toMatchObject({
      noteId: { value: id },
      title: { value: "t" },
      content: undefined,
    });
  });

  it("dispatches the delete", async () => {
    await resolver.deleteNote({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteDeleteCommand);
    expect(command).toMatchObject({ noteId: { value: id } });
  });
});
