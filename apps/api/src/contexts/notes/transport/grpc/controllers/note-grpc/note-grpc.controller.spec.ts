import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import {
  generateEventMetadata,
  PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import { InMemoryEventBus } from "@jsisques/ddd-kit/infrastructure";
import { firstValueFrom } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteGrpcMapper } from "@/contexts/notes/transport/grpc/mappers/note-grpc/note-grpc.mapper";
import { RequestGrants } from "@/core/auth/request-grants";
import { NoteGrpcController } from "./note-grpc.controller";

describe("NoteGrpcController", () => {
  const id = "01890a5d-ac96-774b-bcce-b302099a8057";
  const dispatch = vi.fn().mockResolvedValue({ id: "1" });
  const ask = vi.fn().mockResolvedValue(new PaginatedResult([], 0, 1, 20));
  const events = new InMemoryEventBus();
  const controller = new NoteGrpcController(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
    events,
    new NoteGrpcMapper(),
    // Outside a request it has no token, so a stream would end at once.
    { expiry: () => new AbortController().signal } as RequestGrants,
  );
  controller.onModuleInit();

  beforeEach(() => vi.clearAllMocks());

  it("dispatches the request", async () => {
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

  it("asks with the criteria of the request", async () => {
    await expect(
      controller.find({ filters: [], sorts: [], pagination: null }),
    ).resolves.toEqual({ items: [], total: 0, page: 1, pageSize: 20 });

    const [query] = ask.mock.calls[0]!;
    expect(query).toBeInstanceOf(NoteFindByCriteriaQuery);
    expect(query.criteria.pagination).toEqual({ page: 1, pageSize: 20 });
  });

  it("sends the notes created to who watches", async () => {
    const next = firstValueFrom(controller.watch());

    await events.publish([
      new NoteCreatedEvent(
        generateEventMetadata({
          aggregateId: "01890a5d-ac96-774b-bcce-b302099a8057",
          aggregateType: "NoteAggregate",
          aggregateVersion: 1,
          occurredAt: new Date(0),
        }),
        {
          id: "01890a5d-ac96-774b-bcce-b302099a8057",
          title: "t",
          content: "c",
          createdAt: new Date(0).toISOString(),
        },
      ),
    ]);

    await expect(next).resolves.toMatchObject({ title: "t", version: 1 });
  });

  it("dispatches the update with the fields it receives", async () => {
    dispatch.mockResolvedValueOnce({ id });

    await expect(controller.update({ id, content: "" })).resolves.toEqual({
      id,
    });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteUpdateCommand);
    expect(command).toMatchObject({
      noteId: { value: id },
      title: undefined,
      content: { value: "" },
    });
  });

  it("dispatches the delete", async () => {
    dispatch.mockResolvedValueOnce({ id });

    await expect(controller.delete({ id })).resolves.toEqual({ id });

    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteDeleteCommand);
    expect(command).toMatchObject({ noteId: { value: id } });
  });
});
