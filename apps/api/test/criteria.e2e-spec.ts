// Checks that PostgreSQL answers, through the kit's read repository, what
// `applyCriteria` of ddd-kit answers in memory.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Criteria, type IFilter, type ISort } from "@jsisques/ddd-kit/domain";
import { applyCriteria } from "@jsisques/ddd-kit/infrastructure";
import { MikroOrmReadRepository } from "@jsisques/nestjs-kit/mikro-orm";
import { defineEntity, MikroORM, p } from "@mikro-orm/postgresql";
import { mikroOrmOptions } from "../src/core/database/mikro-orm.options";

const Probe = defineEntity({
  name: "CriteriaProbe",
  tableName: "criteria_probe",
  properties: {
    id: p.integer().primary(),
    title: p.string().nullable(),
    rank: p.integer().nullable(),
    at: p.datetime().nullable(),
  },
});

const day = (n: number) => new Date(Date.UTC(2026, 0, n));

const rows = [
  { id: 1, title: "alpha", rank: 1, at: day(1) },
  { id: 2, title: "Alpha", rank: 2, at: day(2) },
  { id: 3, title: "50% off", rank: 2, at: day(3) },
  { id: 4, title: "500 off", rank: 3, at: null },
  { id: 5, title: "a_b", rank: null, at: day(5) },
  { id: 6, title: "axb", rank: 4, at: day(6) },
  { id: 7, title: "back\\slash", rank: 5, at: day(7) },
  { id: 8, title: null, rank: null, at: null },
];

const filters: IFilter[] = [
  { field: "title", operator: "eq", value: "alpha" },
  { field: "title", operator: "eq", value: null },
  { field: "title", operator: "neq", value: "alpha" },
  { field: "title", operator: "neq", value: null },
  { field: "rank", operator: "gt", value: 2 },
  { field: "rank", operator: "gte", value: 2 },
  { field: "rank", operator: "lt", value: 2 },
  { field: "rank", operator: "lte", value: 2 },
  { field: "rank", operator: "gt", value: null },
  { field: "at", operator: "eq", value: day(2) },
  { field: "at", operator: "gt", value: day(3) },
  { field: "rank", operator: "in", value: [1, 3] },
  { field: "rank", operator: "in", value: [] },
  { field: "title", operator: "contains", value: "lph" },
  { field: "title", operator: "contains", value: "Alp" },
  { field: "title", operator: "contains", value: "0%" },
  { field: "title", operator: "contains", value: "a_" },
  { field: "title", operator: "contains", value: "k\\s" },
];

const byId: ISort = { field: "id", direction: "asc" };

describe("MikroOrmReadRepository against PostgreSQL", () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      ...mikroOrmOptions(process.env["DATABASE_URL"]!),
      entities: [Probe],
    });
    await orm.schema.drop();
    await orm.schema.create();
    await orm.em.fork().insertMany(Probe, rows);
  });

  afterAll(async () => {
    await orm?.schema.drop();
    await orm?.close();
  });

  async function expectSameAsMemory(criteria: Criteria): Promise<void> {
    const repository = new MikroOrmReadRepository<
      number,
      (typeof rows)[number],
      (typeof rows)[number]
    >({ em: orm.em, entity: Probe, toView: (row) => row });
    const found = await repository.findByCriteria(criteria);
    const expected = applyCriteria(rows, criteria);

    expect(found.items.map((row) => row.id)).toEqual(
      expected.items.map((row) => row.id),
    );
    expect(found.total).toBe(expected.total);
  }

  it.each(filters)("filters %j", async (filter) => {
    await expectSameAsMemory(
      new Criteria({ filters: [filter], sorts: [byId] }),
    );
  });

  it("requires every filter", async () => {
    await expectSameAsMemory(
      new Criteria({
        filters: [
          { field: "rank", operator: "gte", value: 2 },
          { field: "title", operator: "contains", value: "off" },
        ],
        sorts: [byId],
      }),
    );
  });

  it.each(["asc", "desc"] as const)(
    "sorts %s with nulls last and paginates",
    async (direction) => {
      for (const field of ["rank", "at"]) {
        for (const page of [1, 3]) {
          await expectSameAsMemory(
            new Criteria({
              sorts: [{ field, direction }, byId],
              pagination: { page, pageSize: 3 },
            }),
          );
        }
      }
    },
  );
});
