import { Criteria, type IFilter } from "@jsisques/ddd-kit/domain";
import { criteriaToMikroOrm } from "./criteria-to-mikro-orm";

const where = (filter: IFilter) =>
  criteriaToMikroOrm(new Criteria({ filters: [filter] })).where;

describe("criteriaToMikroOrm", () => {
  it("translates an empty criteria to no restriction", () => {
    expect(criteriaToMikroOrm(new Criteria())).toEqual({
      where: {},
      options: { orderBy: [] },
    });
  });

  it.each<[IFilter, unknown]>([
    [{ field: "a", operator: "eq", value: 1 }, { a: 1 }],
    [{ field: "a", operator: "eq", value: null }, { a: null }],
    [
      { field: "a", operator: "neq", value: 1 },
      { $or: [{ a: { $ne: 1 } }, { a: null }] },
    ],
    [{ field: "a", operator: "neq", value: null }, { a: { $ne: null } }],
    [{ field: "a", operator: "gt", value: 1 }, { a: { $gt: 1 } }],
    [{ field: "a", operator: "gte", value: 1 }, { a: { $gte: 1 } }],
    [{ field: "a", operator: "lt", value: 1 }, { a: { $lt: 1 } }],
    [{ field: "a", operator: "lte", value: 1 }, { a: { $lte: 1 } }],
    [{ field: "a", operator: "gt", value: null }, { a: { $in: [] } }],
    [{ field: "a", operator: "in", value: [1, 2] }, { a: { $in: [1, 2] } }],
    [{ field: "a", operator: "in", value: [] }, { a: { $in: [] } }],
    [
      { field: "a", operator: "contains", value: "5%_\\" },
      { a: { $like: "%5\\%\\_\\\\%" } },
    ],
    [{ field: "a", operator: "contains", value: 1 }, { a: { $in: [] } }],
  ])("translates %j", (filter, expected) => {
    expect(where(filter)).toEqual({ $and: [expected] });
  });

  it("requires every filter", () => {
    const criteria = new Criteria({
      filters: [
        { field: "a", operator: "eq", value: 1 },
        { field: "b", operator: "eq", value: 2 },
      ],
    });

    expect(criteriaToMikroOrm(criteria).where).toEqual({
      $and: [{ a: 1 }, { b: 2 }],
    });
  });

  it("sorts in order with nulls last and paginates", () => {
    const criteria = new Criteria({
      sorts: [
        { field: "a", direction: "asc" },
        { field: "b", direction: "desc" },
      ],
      pagination: { page: 3, pageSize: 10 },
    });

    expect(criteriaToMikroOrm(criteria).options).toEqual({
      orderBy: [{ a: "asc nulls last" }, { b: "desc nulls last" }],
      limit: 10,
      offset: 20,
    });
  });
});
