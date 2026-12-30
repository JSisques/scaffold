import {
  generateEventMetadata,
  PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import { describe, expect, it } from "vitest";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteTrpcMapper } from "./note-trpc.mapper";

const fields = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  title: "title",
  content: "content",
  version: 2,
};
const createdAt = "2026-01-02T03:04:05.000Z";
const note = new NoteViewModel({ ...fields, createdAt: new Date(createdAt) });
const extended = Object.assign(
  new NoteViewModel({ ...fields, createdAt: new Date(createdAt) }),
  { secret: "secret" },
);
const response = { ...fields, createdAt };

describe("NoteTrpcMapper", () => {
  const mapper = new NoteTrpcMapper();

  it("builds the response of a note", () => {
    expect(mapper.toResponse(note)).toEqual(response);
  });

  it("builds the response of a note from its creation event", () => {
    const event = new NoteCreatedEvent(
      generateEventMetadata({
        aggregateId: fields.id,
        aggregateType: "NoteAggregate",
        aggregateVersion: fields.version,
        occurredAt: new Date(createdAt),
      }),
      {
        ...{ id: fields.id, title: fields.title, content: fields.content },
        createdAt,
        ...{ secret: "secret" },
      },
    );

    expect(mapper.toEventResponse(event)).toEqual(response);
  });

  it("builds the response of a page", () => {
    expect(
      mapper.toPageResponse(new PaginatedResult([note], 21, 2, 20)),
    ).toEqual({ items: [response], total: 21, page: 2, pageSize: 20 });
  });

  it("builds the response of a created note", () => {
    expect(mapper.toCreatedResponse({ id: fields.id })).toEqual({
      id: fields.id,
    });
  });

  it("leaves out a field added to the view model", () => {
    expect(mapper.toResponse(extended)).toEqual(response);
    expect(
      mapper.toPageResponse(new PaginatedResult([extended], 1, 1, 20)),
    ).toEqual({ items: [response], total: 1, page: 1, pageSize: 20 });
  });

  it("builds the response of an updated note", () => {
    expect(
      mapper.toUpdatedResponse({ id: fields.id, ...{ secret: "s" } }),
    ).toEqual({ id: fields.id });
  });

  it("builds the response of a deleted note", () => {
    expect(
      mapper.toDeletedResponse({ id: fields.id, ...{ secret: "s" } }),
    ).toEqual({ id: fields.id });
  });
});
