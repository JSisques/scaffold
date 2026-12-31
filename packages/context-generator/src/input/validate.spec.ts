import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import { GeneratorError, type IAnswers, type IField } from "../model/model.ts";
import { fixture, FILES } from "../testing/fixture.ts";
import { readRepository, type IRepository } from "./repository.ts";
import { validate } from "./validate.ts";

const root = fixture();
after(() => rmSync(root, { recursive: true }));

const answers: IAnswers = {
  context: "billing",
  entity: "invoice",
  plural: "invoices",
  fields: [{ name: "title", type: "string", optional: false }],
  operations: ["search", "create"],
  transports: ["trpc", "rest"],
};
const field = (changes: Partial<IField>): IAnswers => ({
  ...answers,
  fields: [{ name: "title", type: "string", optional: false, ...changes }],
});

describe("readRepository", () => {
  it("reads the transports, contexts, entities and routes", () => {
    const repository = readRepository(root);

    assert.deepEqual(repository.transports, ["rest", "graphql", "mcp", "trpc"]);
    assert.deepEqual(repository.contexts.sort(), [
      "dashboard",
      "notes",
      "reports",
    ]);
    for (const entity of ["note", "job-run", "outbox-message"]) {
      assert.ok(repository.entities.includes(entity), entity);
    }
    for (const route of ["notes", "report-runs", "health"]) {
      assert.ok(repository.routes.includes(route), route);
    }
  });

  it("reads the clients of the web app, and the tests in a browser", () => {
    const { webClients, e2e, textKeys } = readRepository(root);

    assert.deepEqual(webClients, ["rest", "trpc", "graphql"]);
    assert.equal(e2e, true);
    assert.deepEqual(textKeys, ["app", "errors"]);
  });

  it("does not offer a removed client, web app or browser test", () => {
    const without = (...paths: string[]) => {
      const copy = fixture(
        Object.fromEntries(
          Object.entries(FILES).filter(
            ([path]) => !paths.some((part) => path.includes(part)),
          ),
        ),
      );
      const repository = readRepository(copy);
      rmSync(copy, { recursive: true });
      return repository;
    };

    assert.deepEqual(without("trpc-client").webClients, ["rest", "graphql"]);
    assert.deepEqual(without("apps/web/").webClients, []);
    assert.equal(without("apps/e2e/").e2e, false);
  });

  it("does not offer a removed transport", () => {
    const empty = fixture({});

    assert.deepEqual(readRepository(empty).transports, []);
    rmSync(empty, { recursive: true });
  });
});

describe("validate", () => {
  const repository: IRepository = readRepository(root);

  it("gives the model, with operations and transports in their order", () => {
    const model = validate(answers, repository);

    assert.equal(model.entity.pascal, "Invoice");
    assert.deepEqual(model.operations, ["create", "search"]);
    assert.deepEqual(model.transports, ["rest", "trpc"]);
    assert.equal(model.web, undefined);
  });

  it("takes the web client of a chosen transport", () => {
    assert.equal(validate({ ...answers, web: "trpc" }, repository).web, "trpc");
  });

  const rejected: [string, IAnswers, RegExp][] = [
    [
      "a name that is not kebab-case",
      { ...answers, context: "Billing" },
      /kebab/,
    ],
    ["a name with a slash", { ...answers, context: "../x" }, /kebab/],
    ["a reserved word", { ...answers, entity: "class" }, /reserved word/],
    ["a reserved plural", { ...answers, plural: "filters" }, /reserved/],
    ["a reserved entity", { ...answers, entity: "date" }, /reserved/],
    ["a reserved plural", { ...answers, plural: "builders" }, /reserved/],
    [
      "a singular equal to the plural",
      { ...answers, plural: "invoice" },
      /different/,
    ],
    [
      "a context of the api",
      { ...answers, context: "notes" },
      /already exists/,
    ],
    [
      "a context of the web app",
      { ...answers, context: "dashboard" },
      /already exists/,
    ],
    [
      "an entity of the api",
      { ...answers, entity: "note" },
      /already has the entity/,
    ],
    [
      "an entity of the worker",
      { ...answers, entity: "job-run" },
      /already has the entity/,
    ],
    [
      "a table of the platform",
      { ...answers, entity: "outbox-message" },
      /already has/,
    ],
    [
      "a route of another context",
      { ...answers, plural: "notes" },
      /already taken/,
    ],
    [
      "permissions of another context",
      { ...answers, plural: "report-runs" },
      /already taken/,
    ],
    ["no field", { ...answers, fields: [] }, /at least one field/],
    ["a field that is not camelCase", field({ name: "due-at" }), /camelCase/],
    ["the field id", field({ name: "id" }), /reserved/],
    ["the field createdAt", field({ name: "createdAt" }), /reserved/],
    ["the field version", field({ name: "version" }), /reserved/],
    ["a member of a base class", field({ name: "record" }), /reserved/],
    ["a reserved word as a field", field({ name: "default" }), /reserved/],
    [
      "the id of the entity",
      field({ name: "invoiceId" }),
      /taken by the entity/,
    ],
    [
      "a field with the name of the entity",
      field({ name: "invoice" }),
      /taken by the entity/,
    ],
    [
      "duplicated fields",
      { ...answers, fields: [...answers.fields, ...answers.fields] },
      /Duplicated/,
    ],
    [
      "fields with the same file name",
      {
        ...answers,
        fields: [
          { name: "dueAt", type: "date", optional: false },
          { name: "dueAT", type: "date", optional: false },
          { name: "due", type: "date", optional: false },
        ].map(
          (item) =>
            ({ ...item, name: item.name.replace("AT", "At") }) as IField,
        ),
      },
      /Duplicated/,
    ],
    [
      "a field with the name of a method of the builder",
      {
        ...answers,
        fields: [
          { name: "tax", type: "number", optional: false },
          { name: "withTax", type: "boolean", optional: false },
        ],
      },
      /method/,
    ],
    ["min over max", field({ min: 2, max: 1 }), /min is greater/],
    ["a negative length", field({ min: -1 }), /whole number/],
    ["a length that is not whole", field({ max: 1.5 }), /whole number/],
    ["a string of no length", field({ max: 0 }), /1 or more/],
    [
      "a length over the one of PostgreSQL",
      field({ max: 20_000_000 }),
      /at most/,
    ],
    [
      "an integer over 32 bits",
      field({ type: "integer", max: 3e9 }),
      /integer goes/,
    ],
    ["limits in a boolean", field({ type: "boolean", min: 1 }), /no limits/],
    ["limits in a date", field({ type: "date", max: 1 }), /no limits/],
    ["no operation", { ...answers, operations: [] }, /at least one operation/],
    [
      "an unknown operation",
      { ...answers, operations: ["list"] },
      /Unknown operation/,
    ],
    [
      "an unknown transport",
      { ...answers, transports: ["grpc"] },
      /Unknown transport/,
    ],
    [
      "an unknown web client",
      { ...answers, web: "grpc" },
      /Unknown web client/,
    ],
    [
      "a web client that is not chosen",
      { ...answers, web: "graphql" },
      /needs that transport/,
    ],
    [
      "the web app without search",
      { ...answers, operations: ["create"], web: "rest" },
      /needs the search/,
    ],
  ];
  for (const [what, given, reason] of rejected) {
    it(`rejects ${what}`, () => {
      assert.throws(
        () => validate(given, repository),
        (error) =>
          error instanceof GeneratorError && reason.test(error.message),
      );
    });
  }

  it("rejects a transport that was removed", () => {
    assert.throws(
      () => validate(answers, { ...repository, transports: ["rest"] }),
      /was removed/,
    );
  });
});

describe("validate with the web app", () => {
  const repository = readRepository(root);
  const web = { ...answers, web: "rest" };

  const cases: [string, IAnswers, RegExp][] = [
    ["a context named as shared texts", { ...web, context: "app" }, /texts/],
    ["a context that the imports use", { ...web, context: "shared" }, /texts/],
    [
      "a route that the proxy sends to the api",
      { ...web, plural: "api-keys" },
      /proxy/,
    ],
    ["an entity of a component of ui-kit", { ...web, entity: "data" }, /name/],
    [
      "a field that the form uses",
      {
        ...web,
        fields: [{ name: "root", type: "boolean", optional: false }],
      },
      /form/,
    ],
  ];

  for (const [what, given, reason] of cases) {
    it(`refuses ${what}`, () => {
      assert.throws(() => validate({ ...given }, repository), reason);
      // Without the web app, the name is free.
      validate({ ...given, web: undefined }, repository);
    });
  }

  it("refuses a client that was removed from the web app", () => {
    assert.throws(
      () => validate(web, { ...repository, webClients: ["trpc"] }),
      /web client "rest" was removed/,
    );
    assert.throws(
      () => validate(web, { ...repository, webClients: [] }),
      /web app was removed/,
    );
  });
});
