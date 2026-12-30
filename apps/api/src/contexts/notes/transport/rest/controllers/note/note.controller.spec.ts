import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteRestMapper } from "@/contexts/notes/transport/rest/mappers/note-rest/note-rest.mapper";
import { NoteController } from "./note.controller";

const note = new NoteViewModel({
  id: "1",
  title: "t",
  content: "c",
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 1,
});
const page = new PaginatedResult([note], 1, 1, 20);

describe("NoteController", () => {
  const id = "01890a5d-ac96-774b-bcce-b302099a8057";
  const dispatch = vi.fn().mockResolvedValue({ id: "1" });
  const ask = vi.fn().mockResolvedValue(page);
  const controller = new NoteController(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
    new NoteRestMapper(),
  );

  beforeEach(() => vi.clearAllMocks());

  it("dispatches the validated body", async () => {
    await expect(
      controller.create({ title: "t", content: "c" }),
    ).resolves.toEqual({ id: "1" });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteCreateCommand);
    expect(command).toMatchObject({
      title: { value: "t" },
      content: { value: "c" },
    });
  });

  it("asks with the criteria of the query string", async () => {
    const criteria = new Criteria();

    await expect(controller.find(criteria)).resolves.toEqual({
      items: [
        {
          id: "1",
          title: "t",
          content: "c",
          createdAt: "2026-01-02T03:04:05.000Z",
          version: 1,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });

    const [query] = ask.mock.calls[0]!;
    expect(query).toBeInstanceOf(NoteFindByCriteriaQuery);
    expect(query.criteria).toBe(criteria);
  });

  it("answers no field added to the result", async () => {
    dispatch.mockResolvedValueOnce({ id: "1", secret: "s" });

    await expect(
      controller.create({ title: "t", content: "c" }),
    ).resolves.toEqual({ id: "1" });
  });

  it("dispatches the id and the fields to update", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(controller.update(id, { title: "t" })).resolves.toEqual({
      id,
    });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteUpdateCommand);
    expect(command).toMatchObject({
      noteId: { value: id },
      title: { value: "t" },
      content: undefined,
    });
  });

  it("dispatches the delete and answers nothing", async () => {
    dispatch.mockResolvedValueOnce({ id });

    await expect(controller.delete(id)).resolves.toBeUndefined();

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteDeleteCommand);
    expect(command).toMatchObject({ noteId: { value: id } });
  });
});
