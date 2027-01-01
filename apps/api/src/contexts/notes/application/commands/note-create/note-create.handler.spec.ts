import { beforeEach, describe, expect, it } from "vitest";
import {
  type IntegrationEvent,
  InvalidRequestException,
  type IOutbox,
} from "@jsisques/ddd-kit/application";
import type { DomainEvent } from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import { noteCreatedContract } from "@/contexts/notes/application/integration-events/note-created/note-created.integration-event";
import { NoteBuilderFactory } from "@/contexts/notes/domain/builders/note/note-builder.factory";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { NoteCreateCommand } from "./note-create.command";
import { NoteCreateHandler } from "./note-create.handler";

describe("NoteCreateHandler", () => {
  const saved: NoteAggregate[] = [];
  const savedEvents: DomainEvent[] = [];
  const now = new Date("2026-01-02T03:04:05.000Z");
  // setup:if events
  const appended: IntegrationEvent[] = [];
  const calls: string[] = [];
  // setup:end
  const handler = new NoteCreateHandler(
    {
      save: async (note: NoteAggregate) => {
        calls.push("save"); // setup:if events
        saved.push(note);
        savedEvents.push(...note.peekDomainEvents());
      },
      findById: async () => null,
      delete: async () => undefined,
    },
    new NoteBuilderFactory(),
    new FixedClock(now),
    // setup:if events
    {
      append: async (event: IntegrationEvent) => {
        calls.push("append");
        appended.push(event);
      },
    } as IOutbox,
    // setup:end
  );

  beforeEach(() => {
    saved.length = 0;
    savedEvents.length = 0;
    // setup:if events
    appended.length = 0;
    calls.length = 0;
    // setup:end
  });

  it("saves a new note dated by the clock and returns its id", async () => {
    const result = await handler.execute(
      new NoteCreateCommand({ title: "title", content: "content" }),
    );

    expect(saved).toHaveLength(1);
    expect(result).toEqual({ id: saved[0]!.id.value });
    expect(saved[0]!.title.value).toBe("title");
    expect(saved[0]!.content.value).toBe("content");
    expect(saved[0]!.createdAt.value).toEqual(now);
    expect(savedEvents).toEqual([expect.any(NoteCreatedEvent)]);
  });

  // setup:if events
  it("appends the integration event, without the content, after the save", async () => {
    const { id } = await handler.execute(
      new NoteCreateCommand({ title: "title", content: "content" }),
    );

    expect(calls).toEqual(["save", "append"]);
    expect(appended).toHaveLength(1);
    expect(appended[0]).toMatchObject({
      name: "note.created",
      version: 1,
      occurredAt: now,
    });
    expect(appended[0]!.payload).toStrictEqual({
      noteId: id,
      title: "title",
      createdAt: "2026-01-02T03:04:05.000Z",
    });
    expect(noteCreatedContract.payload.parse(appended[0]!.payload)).toEqual(
      appended[0]!.payload,
    );
  });
  // setup:end

  it("turns the input into value objects", () => {
    const command = new NoteCreateCommand({ title: "t", content: "c" });

    expect(command.title).toEqual(new NoteTitleValueObject("t"));
    expect(command.content).toEqual(new NoteContentValueObject("c"));
  });

  it("rejects an invalid input with a problem for each wrong field", () => {
    const create = () => new NoteCreateCommand({ title: "", content: "a\0b" });

    expect(create).toThrow(InvalidRequestException);
    expect(create).toThrow(
      expect.objectContaining({
        issues: [
          expect.objectContaining({
            pointer: "#/title",
            code: "INVALID_STRING",
          }),
          expect.objectContaining({
            pointer: "#/content",
            code: "INVALID_STRING",
          }),
        ],
      }),
    );
  });
});
