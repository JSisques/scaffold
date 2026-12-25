import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { NoteFindByCriteriaTool } from "./note-find-by-criteria.tool";

describe("NoteFindByCriteriaTool", () => {
  const ask = vi.fn().mockResolvedValue({ items: [] });
  const registry = new McpToolRegistry(
    {} as ICommandBus,
    { ask } as unknown as IQueryBus,
  );
  registry.register(new NoteFindByCriteriaTool());

  beforeEach(() => vi.clearAllMocks());

  it("asks with the criteria of its arguments", async () => {
    await expect(
      registry.dispatch("note-find-by-criteria", {
        filters: [{ field: "createdAt", operator: "lt", value: "2026-01-02" }],
        pagination: { pageSize: 5 },
      }),
    ).resolves.toBe('{"items":[]}');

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
});
