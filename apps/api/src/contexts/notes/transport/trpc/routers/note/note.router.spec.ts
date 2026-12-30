import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import {
  generateEventMetadata,
  PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RequestGrants } from "@/core/auth/request-grants";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteTrpcMapper } from "@/contexts/notes/transport/trpc/mappers/note-trpc/note-trpc.mapper";
import { NoteRouter } from "./note.router";

const response = {
  id: "1",
  title: "t",
  content: "c",
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};
const note = new NoteViewModel({
  ...response,
  createdAt: new Date(response.createdAt),
});
const event = new NoteCreatedEvent(
  generateEventMetadata({
    aggregateId: "1",
    aggregateType: "NoteAggregate",
    aggregateVersion: 1,
    occurredAt: new Date(response.createdAt),
  }),
  { id: "1", title: "t", content: "c", createdAt: response.createdAt },
);
const context = {
  kit: {
    errors: new ErrorStatusRegistry(),
    authorize: async () => undefined,
    openSubscription: () => undefined,
  },
};

describe("NoteRouter", () => {
  const id = "01890a5d-ac96-774b-bcce-b302099a8057";
  const dispatch = vi.fn().mockResolvedValue({ id: "1" });
  const ask = vi.fn().mockResolvedValue(new PaginatedResult([note], 1, 1, 20));
  const noteRouter = new NoteRouter(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
    new NoteTrpcMapper(),
    { expiry: () => new AbortController().signal } as unknown as RequestGrants,
  );
  const caller = noteRouter.router.createCaller(context);

  beforeEach(() => vi.clearAllMocks());

  it("dispatches the command and answers its result", async () => {
    dispatch.mockResolvedValueOnce({ id: "1", secret: "s" });

    await expect(caller.create({ title: "t", content: "c" })).resolves.toEqual({
      id: "1",
    });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteCreateCommand);
    expect(command).toMatchObject({
      title: { value: "t" },
      content: { value: "c" },
    });
  });

  it("dispatches nothing on invalid input", async () => {
    await expect(caller.create({ title: "t" } as never)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("dispatches the update and answers its result", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(caller.update({ id, title: "t" })).resolves.toEqual({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteUpdateCommand);
    expect(command).toMatchObject({
      noteId: { value: id },
      title: { value: "t" },
      content: undefined,
    });
  });

  it("dispatches the delete and answers its result", async () => {
    dispatch.mockResolvedValueOnce({ id, secret: "s" });

    await expect(caller.delete({ id })).resolves.toEqual({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteDeleteCommand);
    expect(command).toMatchObject({ noteId: { value: id } });
  });

  it("asks with the criteria of its input", async () => {
    await expect(
      caller.findByCriteria({
        filters: [{ field: "createdAt", operator: "lt", value: "2026-01-02" }],
        pagination: { pageSize: 5 },
      }),
    ).resolves.toEqual({
      items: [response],
      total: 1,
      page: 1,
      pageSize: 20,
    });

    const [query] = ask.mock.calls[0]!;
    expect(query).toBeInstanceOf(NoteFindByCriteriaQuery);
    expect(query.criteria).toMatchObject({
      filters: [
        { field: "createdAt", operator: "lt", value: new Date("2026-01-02") },
      ],
      pagination: { page: 1, pageSize: 5 },
    });
  });

  it("asks nothing over the page limit", async () => {
    await expect(
      caller.findByCriteria({ pagination: { pageSize: 101 } }),
    ).rejects.toMatchObject({
      cause: { issues: [{ parameter: "pagination.pageSize" }] },
    });
    expect(ask).not.toHaveBeenCalled();
  });

  it("sends each created note to every subscriber until it leaves", async () => {
    const leave = new AbortController();
    const events = noteRouter["events"];
    const subscriber = noteRouter.router.createCaller(context, {
      signal: leave.signal,
    });
    const notes = [
      (await subscriber.created())[Symbol.asyncIterator](),
      (await subscriber.created())[Symbol.asyncIterator](),
    ];
    const received = notes.map((iterator) => iterator.next());
    await vi.waitFor(() => expect(events.listenerCount("created")).toBe(2));

    await noteRouter.handle(event);

    await expect(Promise.all(received)).resolves.toEqual([
      { done: false, value: response },
      { done: false, value: response },
    ]);
    const ended = notes.map((iterator) => iterator.next());
    leave.abort();
    await Promise.allSettled(ended);
    expect(events.listenerCount("created")).toBe(0);
    expect(events.getMaxListeners()).toBe(0);
  });
});
