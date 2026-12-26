import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteMcpMapper } from "@/contexts/notes/transport/mcp/mappers/note-mcp/note-mcp.mapper";
import { NoteFindByCriteriaTool } from "./note-find-by-criteria.tool";

const note = new NoteViewModel({
  id: "1",
  title: "t",
  content: "c",
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 1,
});
const page = new PaginatedResult([note], 1, 1, 20);

describe("NoteFindByCriteriaTool", () => {
  const ask = vi.fn().mockResolvedValue(page);
  const registry = new McpToolRegistry(
    {} as ICommandBus,
    { ask } as unknown as IQueryBus,
  );
  registry.register(new NoteFindByCriteriaTool(new NoteMcpMapper()));

  beforeEach(() => vi.clearAllMocks());

  it("asks with the criteria of its arguments", async () => {
    await expect(
      registry.dispatch("note-find-by-criteria", {
        filters: [{ field: "createdAt", operator: "lt", value: "2026-01-02" }],
        pagination: { pageSize: 5 },
      }),
    ).resolves.toBe(
      '{"items":[{"id":"1","title":"t","content":"c","createdAt":"2026-01-02T03:04:05.000Z","version":1}],"total":1,"page":1,"pageSize":20}',
    );

    expect(ask.mock.calls[0]![0].criteria).toMatchObject({
      filters: [
        { field: "createdAt", operator: "lt", value: new Date("2026-01-02") },
      ],
      pagination: { page: 1, pageSize: 5 },
    });
  });

  it("keeps every filter on the same field and operator", async () => {
    const filters = [
      { field: "title", operator: "in", value: ["a", "b"] },
      { field: "title", operator: "in", value: ["b"] },
      { field: "title", operator: "contains", value: "a" },
      { field: "title", operator: "contains", value: "b" },
    ];

    await registry.dispatch("note-find-by-criteria", { filters });

    expect(ask.mock.calls[0]![0].criteria.filters).toEqual(filters);
  });

  it.each([
    { pageSize: 3 },
    { pagination: { size: 3 } },
    { filters: "title" },
    { filters: [{ field: "title", operator: "like", value: "a" }] },
  ])("asks nothing on %j", async (input) => {
    await expect(
      registry.dispatch("note-find-by-criteria", input),
    ).rejects.toThrow(InvalidRequestException);
    expect(ask).not.toHaveBeenCalled();
  });

  it("names the wrong argument as the client sent it", async () => {
    await expect(
      registry.dispatch("note-find-by-criteria", {
        filters: [{ field: "createdAt", operator: "lt", value: "yesterday" }],
        pagination: { pageSize: 101 },
      }),
    ).rejects.toMatchObject({
      issues: [
        { parameter: "filters[0].value" },
        { parameter: "pagination.pageSize" },
      ],
    });
    expect(ask).not.toHaveBeenCalled();
  });

  it("answers no field added to the view model", async () => {
    const extended = Object.assign(new NoteViewModel(note), { secret: "s" });
    ask.mockResolvedValueOnce(new PaginatedResult([extended], 1, 1, 20));

    await expect(
      registry.dispatch("note-find-by-criteria", {}),
    ).resolves.not.toContain("secret");
  });
});
