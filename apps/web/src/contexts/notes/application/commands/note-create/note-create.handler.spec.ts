import { describe, expect, it, vi } from "vitest";
import { NoteCreateCommand } from "./note-create.command";
import { NoteCreateHandler } from "./note-create.handler";

describe("NoteCreateHandler", () => {
  it("creates the note with value objects", async () => {
    const repository = { create: vi.fn().mockResolvedValue({ id: "1" }) };

    const result = await new NoteCreateHandler(repository).execute(
      new NoteCreateCommand({ title: "Hello", content: "World" }),
    );

    expect(result).toEqual({ id: "1" });
    const [note] = repository.create.mock.calls[0]!;
    expect([note.title.value, note.content.value]).toEqual(["Hello", "World"]);
  });
});
