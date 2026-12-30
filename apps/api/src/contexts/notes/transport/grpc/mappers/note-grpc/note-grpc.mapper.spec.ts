import {
  FILTER_OPERATOR,
  generateEventMetadata,
  PaginatedResult,
  SORT_DIRECTION,
} from "@jsisques/ddd-kit/domain";
import { loadSync, type ServiceDefinition } from "@grpc/proto-loader";
import { NOTES_LOADER_OPTIONS, NOTES_PROTO_PATH } from "@repo/contracts/notes";
import { describe, expect, it } from "vitest";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteGrpcMapper } from "./note-grpc.mapper";

const fields = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  title: "title",
  content: "content",
  version: 2,
};
const createdAt = "2026-01-02T03:04:05.006Z";
const note = new NoteViewModel({ ...fields, createdAt: new Date(createdAt) });
const extended = Object.assign(
  new NoteViewModel({ ...fields, createdAt: new Date(createdAt) }),
  { secret: "secret" },
);
const response = { ...fields, createdAt };

const valuesOf = (name: string) =>
  (
    loadSync(NOTES_PROTO_PATH)[`notes.v1.${name}`] as unknown as {
      type: { value: { name: string }[] };
    }
  ).type.value.map((value) => value.name);

describe("NoteGrpcMapper", () => {
  const mapper = new NoteGrpcMapper();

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
  });

  it("has a name in the .proto for each operator and direction", () => {
    expect(valuesOf("FilterOperator")).toEqual([
      "FILTER_OPERATOR_UNSPECIFIED",
      ...FILTER_OPERATOR.map((name) => `FILTER_OPERATOR_${name.toUpperCase()}`),
    ]);
    expect(valuesOf("SortDirection")).toEqual([
      "SORT_DIRECTION_UNSPECIFIED",
      ...SORT_DIRECTION.map((name) => `SORT_DIRECTION_${name.toUpperCase()}`),
    ]);
  });

  it.each([
    ["FILTER_OPERATOR_EQ", ["a"], "a"],
    ["FILTER_OPERATOR_IN", ["a"], ["a"]],
    ["FILTER_OPERATOR_IN", [], undefined],
    ["FILTER_OPERATOR_EQ", [], undefined],
    ["FILTER_OPERATOR_EQ", ["a", "b"], ["a", "b"]],
  ] as const)("turns %s of %j into %j", (operator, values, value) => {
    const { filters } = mapper.toCriteriaInput({
      filters: [{ field: "title", operator, values: [...values] }],
      sorts: [],
      pagination: null,
    });

    expect(filters).toEqual([
      {
        field: "title",
        operator: operator.replace("FILTER_OPERATOR_", "").toLowerCase(),
        value,
      },
    ]);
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

  it("leaves out the fields that an update does not send", () => {
    const { UpdateNote } = loadSync(NOTES_PROTO_PATH, NOTES_LOADER_OPTIONS)[
      "notes.v1.NotesService"
    ] as ServiceDefinition;
    const received = (request: object) =>
      UpdateNote!.requestDeserialize(UpdateNote!.requestSerialize(request));

    expect(received({ id: "1" })).toEqual({ id: "1" });
    expect(received({ id: "1", content: "" })).toEqual({
      id: "1",
      content: "",
    });
  });
});
