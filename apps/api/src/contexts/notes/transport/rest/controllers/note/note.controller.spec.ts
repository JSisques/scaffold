import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { Criteria } from "@jsisques/ddd-kit/domain";
import { CreateNoteCommand } from "@/contexts/notes/application/commands/create-note/create-note.command";
import { FindNotesQuery } from "@/contexts/notes/application/queries/find-notes/find-notes.query";
import { NoteController } from "./note.controller";

describe("NoteController", () => {
  const dispatch = vi.fn().mockResolvedValue({ id: "1" });
  const ask = vi.fn().mockResolvedValue("page");
  const controller = new NoteController(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
  );

  beforeEach(() => vi.clearAllMocks());

  it("dispatches the validated body", async () => {
    await expect(
      controller.create({ title: "t", content: "c" }),
    ).resolves.toEqual({ id: "1" });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(CreateNoteCommand);
    expect(command).toMatchObject({
      title: { value: "t" },
      content: { value: "c" },
    });
  });

  it("asks with the criteria of the query string", async () => {
    const criteria = new Criteria();

    await expect(controller.find(criteria)).resolves.toBe("page");

    const [query] = ask.mock.calls[0]!;
    expect(query).toBeInstanceOf(FindNotesQuery);
    expect(query.criteria).toBe(criteria);
  });
});
