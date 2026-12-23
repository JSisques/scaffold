import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import type { IncomingMessage } from "node:http";
import { CreateNoteCommand } from "../../../../application/commands/create-note/create-note.command";
import { FindNotesQuery } from "../../../../application/queries/find-notes/find-notes.query";
import { NoteController } from "./note.controller";

describe("NoteController", () => {
  const dispatch = jest.fn().mockResolvedValue({ id: "1" });
  const ask = jest.fn().mockResolvedValue("page");
  const controller = new NoteController(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
  );
  const get = (url: string) => controller.find({ url } as IncomingMessage);

  beforeEach(() => jest.clearAllMocks());

  it("dispatches the validated body", async () => {
    await expect(
      controller.create({ title: "t", content: "c", extra: true }),
    ).resolves.toEqual({ id: "1" });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(CreateNoteCommand);
    expect(command).toMatchObject({ title: "t", content: "c" });
  });

  it.each([undefined, {}, { title: 1, content: "c" }])(
    "rejects the body %p",
    async (body) => {
      await expect(controller.create(body)).rejects.toThrow(
        InvalidRequestException,
      );
      expect(dispatch).not.toHaveBeenCalled();
    },
  );

  it("asks with the criteria of the raw query string", async () => {
    await expect(
      get(
        "/notes?filter[createdAt][gte]=2026-01-02&sort=-title&page=2&pageSize=5",
      ),
    ).resolves.toBe("page");

    const [query] = ask.mock.calls[0]!;
    expect(query).toBeInstanceOf(FindNotesQuery);
    expect(query.criteria).toMatchObject({
      filters: [
        {
          field: "createdAt",
          operator: "gte",
          value: new Date("2026-01-02"),
        },
      ],
      sorts: [{ field: "title", direction: "desc" }],
      pagination: { page: 2, pageSize: 5 },
    });
  });

  it("paginates by 20 by default", async () => {
    await get("/notes?page=3");

    expect(ask.mock.calls[0]![0].criteria.pagination).toEqual({
      page: 3,
      pageSize: 20,
    });
  });

  it.each(["/notes?filter[nope][eq]=1", "/notes?page=0"])(
    "rejects %s",
    async (url) => {
      await expect(get(url)).rejects.toThrow(InvalidRequestException);
      expect(ask).not.toHaveBeenCalled();
    },
  );
});
