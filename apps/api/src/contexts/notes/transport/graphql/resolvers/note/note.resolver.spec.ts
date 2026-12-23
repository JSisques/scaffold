import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { NoteResolver } from "./note.resolver";

describe("NoteResolver", () => {
  const dispatch = jest.fn().mockResolvedValue({ id: "1" });
  const ask = jest.fn().mockResolvedValue("page");
  const resolver = new NoteResolver(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
  );

  beforeEach(() => jest.clearAllMocks());

  it("dispatches the input", async () => {
    await expect(
      resolver.createNote({ title: "t", content: "c" }),
    ).resolves.toEqual({ id: "1" });
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      title: "t",
      content: "c",
    });
  });

  it("asks with the criteria of the arguments", async () => {
    await resolver.notes(
      [
        { field: "title", operator: "in", values: ["a", "b"] },
        { field: "createdAt", operator: "gt", value: "2026-01-02" },
      ],
      [{ field: "title", direction: "asc" }],
      { page: 2 },
    );

    expect(ask.mock.calls[0]![0].criteria).toMatchObject({
      filters: [
        { field: "title", operator: "in", value: ["a", "b"] },
        { field: "createdAt", operator: "gt", value: new Date("2026-01-02") },
      ],
      sorts: [{ field: "title", direction: "asc" }],
      pagination: { page: 2, pageSize: 20 },
    });
  });

  it.each([
    ["value", { operator: "in", value: "a", values: ["b"] }],
    ["value", { operator: "in", value: "a" }],
    ["values", { operator: "eq", value: "a", values: ["b"] }],
    ["values", { operator: "eq", values: ["b"] }],
  ])(
    "rejects a filter with a %s its operator ignores",
    async (name, filter) => {
      await expect(
        resolver.notes([{ field: "title", ...filter }]),
      ).rejects.toMatchObject({
        issues: [{ parameter: `filters[0].${name}` }],
      });
      expect(ask).not.toHaveBeenCalled();
    },
  );

  it("takes a null in the other field as not given", async () => {
    await resolver.notes([
      { field: "title", operator: "in", value: null, values: ["a"] },
      { field: "title", operator: "eq", value: "a", values: null },
    ]);

    expect(ask.mock.calls[0]![0].criteria.filters).toEqual([
      { field: "title", operator: "in", value: ["a"] },
      { field: "title", operator: "eq", value: "a" },
    ]);
  });

  it("rejects a value that is not a date", async () => {
    await expect(
      resolver.notes([{ field: "createdAt", operator: "gt", value: "x" }]),
    ).rejects.toThrow(InvalidRequestException);
    expect(ask).not.toHaveBeenCalled();
  });
});
