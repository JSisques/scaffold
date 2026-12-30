// Checks `schema.graphql` against the schema that the api serves.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { INestApplication } from "@nestjs/common";
import { GraphQLSchemaHost } from "@nestjs/graphql";
import { printSchema } from "graphql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp } from "./start-app";

const file = path.resolve(__dirname, "../schema.graphql");

describe("GraphQL schema (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it("is the one that the api serves", () => {
    const { schema } = app.get(GraphQLSchemaHost, { strict: false });

    expect(readFileSync(file, "utf8")).toBe(`${printSchema(schema)}\n`);
  });
});
