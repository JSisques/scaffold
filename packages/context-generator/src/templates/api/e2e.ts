/**
 * The end-to-end specs of a context: one for each transport, and one of the
 * persistence. They prove the generated context, not the platform.
 */
import { filterable, filterType } from "./application.ts";
import {
  file,
  first,
  lines,
  none,
  second,
  values,
  vo,
  when,
  type IContext,
  type IFieldContext,
} from "./context.ts";
import { literal, problemCode, type IInvalid } from "./samples.ts";
import { stripNonCode, type IBody } from "../../output/imports.ts";

const optional = ({ fields }: IContext) =>
  fields.filter((field) => field.optional);
const required = ({ fields }: IContext) =>
  fields.filter((field) => !field.optional);

/** The field that the specs of an update change. */
const changed = ({ fields }: IContext) =>
  fields.find(({ sample }) => sample.a !== sample.b) ?? fields[0]!;

/** `name: null` for each optional field. */
const nulls = (context: IContext) =>
  optional(context)
    .map(({ name }) => `${name}: null`)
    .join(", ");

const stored = (field: IFieldContext, value: unknown) =>
  field.type === "date" && value !== null
    ? `new Date(${literal(value as string)})`
    : literal(value as string | null);

/** The values that reach the value object and are refused. */
const refused = (context: IContext, sendable: (invalid: IInvalid) => boolean) =>
  context.fields.flatMap((field) =>
    field.sample.invalid.filter(sendable).map(({ code }) => ({ field, code })),
  );

/** Cases of an update that a transport refuses: `[changes, field]`. */
const refusedUpdates = (
  context: IContext,
  sendable: (invalid: IInvalid) => boolean,
) => [
  ...refused(context, sendable).map(
    ({ field, code }) => `[{ ${field.name}: ${code} }, "${field.name}"],`,
  ),
  ...required(context).map(({ name }) => `[{ ${name}: null }, "${name}"],`),
];

const isWire = ({ wire }: IInvalid) => wire;
const isGraphql = ({ graphql }: IInvalid) => graphql;

/** The rows that the list specs read: two samples and one without optionals. */
const ROWS = [first, second, none];

/** The rows that have a value in a field. */
const matches = (field: IFieldContext) =>
  ROWS.flatMap((row, index) => (row(field) === field.sample.a ? [index] : []));

/** `[field, value, rows that have it]` for each filterable field. */
const filters = (context: IContext) =>
  filterable(context).map(
    (field) =>
      `["${field.name}", ${literal(String(field.sample.a))}, [${matches(field).join(", ")}]],`,
  );

const typedFilters = (context: IContext) =>
  filterable(context)
    .filter((field) => filterType(field) !== "string")
    .map(({ name }) => `"${name}"`);

type Declaration = [name: string, code: string];

/**
 * The declarations that the body reads, or that another one of them reads, so a
 * spec has no unused constant.
 */
function declare(declarations: Declaration[], body: string): string {
  let used = body;
  const kept: string[] = [];
  for (const [name, code] of [...declarations].reverse()) {
    if (!new RegExp(`\\b${name}\\b`).test(stripNonCode(used))) continue;
    used += code;
    kept.unshift(code);
  }
  return kept.join("\n");
}

/** The start of every spec: its own moment and its values. */
function preamble(context: IContext, body: string): string {
  const { fields } = context;
  const object = (pick: typeof none, dates: "text" | "date") =>
    `{\n${values(fields, pick, dates)}\n}`;
  const list = (name: string, sample: string, dates: "text" | "date") =>
    `const ${name} = [
  ${sample},
  ${object(second, dates)},
  ${object(none, dates)},
];`;
  return `// Its rows are told apart by their \`createdAt\`: a moment of the 1900s that no
// one else writes. Nothing else is read or deleted.
${declare(
  [
    [
      "at",
      "const at = Date.UTC(1900, 0, 1) + Math.floor(Math.random() * 1e12);",
    ],
    ["input", `const input = ${object(first, "text")};`],
    ["row", `const row = ${object(first, "date")};`],
    [
      "listed",
      "// The rows of the list, a while after the others.\nconst listed = at + 10_000;",
    ],
    ["inputs", list("inputs", "input", "text")],
    ["rows", list("rows", "row", "date")],
  ],
  body,
)}
`;
}

/** Reading and writing the table of the context, without its own code. */
const database = ({ entity }: IContext, body: string) => {
  const E = entity.pascal;
  return declare(
    [
      ["table", "  const table = () => app.get(MikroORM).em.fork();"],
      [
        "stored",
        `  const stored = (id: string) => table().findOne(${E}Entity, { id });`,
      ],
      [
        "seed",
        `  const seed = async (values: object = row, createdAt = at) => {
    const id = ${E}IdValueObject.generate().value;
    await table().insert(${E}Entity, {
      id,
      ...(values as typeof row),
      createdAt: new Date(createdAt),
      version: 1,
    });
    return id;
  };`,
      ],
    ],
    body,
  );
};

/** The seed of the rows of a list, in a `describe` of their own. */
const seedList = (body: string) =>
  declare(
    [
      [
        "ids",
        `    const ids: string[] = [];
    beforeAll(async () => {
      for (const [index, values] of rows.entries()) {
        ids.push(await seed(values, listed + index));
      }
    });`,
      ],
      [
        "expected",
        `    const expected = (index: number) => ({
      id: ids[index],
      ...inputs[index],
      createdAt: new Date(listed + index).toISOString(),
      version: 1,
    });`,
      ],
      [
        "window",
        `    const window = [
      {
        field: "createdAt",
        operator: "gte" as const,
        value: new Date(listed).toISOString(),
      },
      {
        field: "createdAt",
        operator: "lt" as const,
        value: new Date(listed + rows.length).toISOString(),
      },
    ];`,
      ],
      [
        "byCreatedAt",
        `    const byCreatedAt = [{ field: "createdAt", direction: "asc" as const }];`,
      ],
    ],
    body,
  );

const rateLimit = `// One app answers all of these calls. \`core.module.ts\` reads it when it is imported.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));
`;

/** A spec, with `@database` and `@seedList` filled with what it reads. */
function spec(context: IContext, suffix: string, body: string) {
  const [start = "", list] = body.split("@seedList\n");
  const listed =
    list === undefined ? start : `${start}${seedList(list)}\n${list}`;
  const filled = listed.replace("@database", () => database(context, listed));
  return file(
    `apps/api/test/${context.context.kebab}-${suffix}.e2e-spec.ts`,
    `// Needs the migrations applied.
${preamble(context, filled)}
${suffix === "persistence" ? "" : rateLimit}
${filled}`,
  );
}

const title = (context: IContext, over: string) => {
  const words = context.context.words;
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} ${over} (e2e)`;
};

function rest(context: IContext): IBody {
  const { entity, plural, has } = context;
  const route = `"/v1/${plural.kebab}"`;
  const one = `\`/v1/${plural.kebab}/\${id}\``;
  const field = changed(context);
  const updates = refusedUpdates(context, isWire);
  const creations = refused(context, isWire);
  return spec(
    context,
    "rest",
    `describe("${title(context, "over REST")}", () => {
  let app: INestApplication;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const http = () => user;
@database

  beforeAll(async () => {
    app = await startApp();
    user = await signedIn(app);
  });

  afterAll(async () => {
    await app.close();
  });
${when(
  has("create"),
  `
  it("creates ${context.one}", async () => {
    const { body } = await http().post(${route}).send(input).expect(201);

    expect(body).toEqual({ id: expect.any(String) });
    await expect(stored(body.id)).resolves.toMatchObject({
      ...row,
      version: 1,
    });
  });
${when(
  optional(context).length > 0,
  `
  it("stores null in an optional field that is left out", async () => {
    const { body } = await http()
      .post(${route})
      .send({ ${required(context)
        .map(({ name }) => `${name}: input.${name}`)
        .join(", ")} })
      .expect(201);

    await expect(stored(body.id)).resolves.toMatchObject({ ${nulls(context)} });
  });
`,
)}${when(
    creations.length > 0,
    `
  it.each([
${lines(creations, ({ field, code }) => `    ["${field.name}", ${code}, "${problemCode(field)}"],`)}
  ])("answers 400 to a wrong %s: %j", async (field, value, code) => {
    const { body } = await http()
      .post(${route})
      .send({ ...input, [field]: value })
      .expect(400);

    expect(body).toMatchObject({
      code: "INVALID_REQUEST",
      errors: [{ pointer: \`#/\${field}\`, code }],
    });
  });
`,
  )}`,
)}${when(
      has("search"),
      `
  describe("the list", () => {
@seedList
    const list = (query: Record<string, string> = {}) =>
      http()
        .get(${route})
        .query({
          "filter[createdAt][gte]": window[0]!.value,
          "filter[createdAt][lt]": window[1]!.value,
          sort: "createdAt",
          ...query,
        });

    it("reads them back", async () => {
      const { body } = await list().expect(200);

      expect(body).toEqual({
        items: [expected(0), expected(1), expected(2)],
        total: 3,
        page: 1,
        pageSize: 20,
      });
    });

    it("sorts and paginates", async () => {
      const { body } = await list({
        sort: "-createdAt",
        page: "2",
        pageSize: "2",
      }).expect(200);

      expect(body).toEqual({
        items: [expected(0)],
        total: 3,
        page: 2,
        pageSize: 2,
      });
    });
${when(
  filters(context).length > 0,
  `
    it.each([
${lines(filters(context), (item) => `      ${item}`)}
    ] as [string, string, number[]][])("filters by %s", async (field, value, found) => {
      const { body } = await list({ [\`filter[\${field}][eq]\`]: value }).expect(200);

      expect(body.items).toEqual(found.map(expected));
    });
`,
)}
    it.each([
      { pageSize: "101" },
      { sort: "version" },
${lines(typedFilters(context), (name) => `      { [\`filter[\${${name}}][eq]\`]: "x" },`)}
    ] as Record<string, string>[])("answers 400 to %j", async (query) => {
      const { body } = await list(query).expect(400);

      expect(body).toMatchObject({ code: "INVALID_REQUEST" });
    });
  });
`,
    )}${when(
      has("update"),
      `
  it("updates only the field that it receives", async () => {
    const id = await seed();

    const { body } = await http()
      .patch(${one})
      .send({ ${field.name}: ${literal(field.sample.b)} })
      .expect(200);

    expect(body).toEqual({ id });
    await expect(stored(id)).resolves.toMatchObject({
      ...row,
      ${field.name}: ${stored(field, field.sample.b)},
      version: 2,
    });
  });
${when(
  optional(context).length > 0,
  `
  it("clears an optional field with null", async () => {
    const id = await seed();

    await http().patch(${one}).send({ ${nulls(context)} }).expect(200);

    await expect(stored(id)).resolves.toMatchObject({ ${nulls(context)} });
  });
`,
)}${when(
        updates.length > 0,
        `
  it.each([
${lines(updates, (item) => `    ${item}`)}
  ] as [object, string][])(
    "answers 400 to the update %j and changes nothing",
    async (changes, field) => {
      const id = await seed();

      const { body } = await http().patch(${one}).send(changes).expect(400);

      expect(body).toMatchObject({
        code: "INVALID_REQUEST",
        errors: [{ pointer: \`#/\${field}\` }],
      });
      await expect(stored(id)).resolves.toMatchObject({ ...row, version: 1 });
    },
  );
`,
      )}`,
    )}${when(
      has("delete"),
      `
  it("deletes ${context.one}", async () => {
    const id = await seed();

    const { text } = await http().delete(${one}).expect(204);

    expect(text).toBe("");
    await expect(stored(id)).resolves.toBeNull();
  });
`,
    )}${when(
      context.finds,
      `
  it.each([${idMethods(context)}])(
    "answers 404 to the %s of ${context.one} that does not exist",
    async (method) => {
      const { body } = await http()
        [method](\`/v1/${plural.kebab}/\${generateUuidV7()}\`)
        .send({})
        .expect(404);

      expect(body).toMatchObject({ code: "${entity.constant}_NOT_FOUND" });
    },
  );

  it.each([${idMethods(context)}])(
    "answers 400 to the %s of an id that is not one",
    async (method) => {
      const { body } = await http()
        [method]("/v1/${plural.kebab}/nope")
        .send({})
        .expect(400);

      expect(body).toMatchObject({
        code: "INVALID_REQUEST",
        errors: [{ pointer: "#/id" }],
      });
    },
  );
`,
    )}});
`,
  );
}

const idMethods = ({ has }: IContext) =>
  [
    ...(has("update") ? ['"patch" as const'] : []),
    ...(has("delete") ? ['"delete" as const'] : []),
  ].join(", ");

/** `update` and `delete`, the operations on one id. */
const idOperations = ({ has }: IContext) =>
  (["update", "delete"] as const).filter(has);

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function graphql(context: IContext): IBody {
  const { entity, plural, fields, has } = context;
  const E = entity.pascal;
  const field = changed(context);
  const updates = refusedUpdates(context, isGraphql);
  const creations = refused(context, isGraphql);
  const mutation = (operation: "create" | "update" | "delete") =>
    `const ${operation.toUpperCase()} = \`mutation ($input: ${E}${capital(operation)}Input!) {
  ${operation}${E}(input: $input) { id }
}\`;
`;
  const documents = [
    ...(["create", "update", "delete"] as const).filter(has).map(mutation),
    ...(has("search")
      ? [
          `const LIST = \`query ($criteria: CriteriaInput) {
  ${plural.camel}(criteria: $criteria) {
    total page pageSize items { id ${fields.map(({ name }) => name).join(" ")} createdAt version }
  }
}\`;
`,
        ]
      : []),
  ];
  return spec(
    context,
    "graphql",
    `${documents.join("\n")}
describe("${title(context, "over GraphQL")}", () => {
  let app: INestApplication;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const send = (query: string, variables: object) =>
    user.post("/graphql").send({ query, variables });
@database

  beforeAll(async () => {
    app = await startApp();
    user = await signedIn(app);
  });

  afterAll(async () => {
    await app.close();
  });
${when(
  has("create"),
  `
  it("creates ${context.one}", async () => {
    const { body } = await send(CREATE, { input });

    await expect(stored(body.data.create${E}.id)).resolves.toMatchObject({
      ...row,
      version: 1,
    });
  });
${when(
  creations.length > 0,
  `
  it.each([
${lines(creations, ({ field, code }) => `    ["${field.name}", ${code}, "${problemCode(field)}"],`)}
  ])("answers 400 to a wrong %s: %j", async (field, value, code) => {
    const { body } = await send(CREATE, {
      input: { ...input, [field]: value },
    });

    expect(body.errors[0].extensions).toMatchObject({
      code: "INVALID_REQUEST",
      status: 400,
      errors: [{ pointer: \`#/\${field}\`, code }],
    });
  });
`,
)}`,
)}${when(
      has("search"),
      `
  describe("the list", () => {
@seedList
    const list = async (criteria: object) =>
      (await send(LIST, { criteria })).body;

    it("reads them back", async () => {
      const { data } = await list({ filters: window, sorts: byCreatedAt });

      expect(data.${plural.camel}).toEqual({
        items: [expected(0), expected(1), expected(2)],
        total: 3,
        page: 1,
        pageSize: 20,
      });
    });

    it("sorts and paginates", async () => {
      const { data } = await list({
        filters: window,
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 2 },
      });

      expect(data.${plural.camel}).toMatchObject({
        items: [expected(0)],
        total: 3,
        page: 2,
      });
    });
${when(
  filters(context).length > 0,
  `
    it.each([
${lines(filters(context), (item) => `      ${item}`)}
    ] as [string, string, number[]][])("filters by %s", async (field, value, found) => {
      const { data } = await list({
        filters: [...window, { field, operator: "eq", value }],
        sorts: byCreatedAt,
      });

      expect(data.${plural.camel}.items).toEqual(found.map(expected));
    });
`,
)}
    it.each([
      { pagination: { pageSize: 101 } },
      { sorts: [{ field: "version", direction: "asc" }] },
${lines(typedFilters(context), (name) => `      { filters: [{ field: ${name}, operator: "eq", value: "x" }] },`)}
    ])("answers 400 to %j", async (criteria) => {
      const { errors } = await list(criteria);

      expect(errors[0].extensions).toMatchObject({
        code: "INVALID_REQUEST",
        status: 400,
      });
    });
  });
`,
    )}${when(
      has("update"),
      `
  it("updates only the field that it receives", async () => {
    const id = await seed();

    const { body } = await send(UPDATE, {
      input: { id, ${field.name}: ${literal(field.sample.b)} },
    });

    expect(body.data.update${E}).toEqual({ id });
    await expect(stored(id)).resolves.toMatchObject({
      ...row,
      ${field.name}: ${stored(field, field.sample.b)},
      version: 2,
    });
  });
${when(
  optional(context).length > 0,
  `
  it("clears an optional field with null", async () => {
    const id = await seed();

    await send(UPDATE, { input: { id, ${nulls(context)} } });

    await expect(stored(id)).resolves.toMatchObject({ ${nulls(context)} });
  });
`,
)}${when(
        updates.length > 0,
        `
  it.each([
${lines(updates, (item) => `    ${item}`)}
  ] as [object, string][])(
    "answers 400 to the update %j and changes nothing",
    async (changes, field) => {
      const id = await seed();

      const { body } = await send(UPDATE, { input: { id, ...changes } });

      expect(body.errors[0].extensions).toMatchObject({
        code: "INVALID_REQUEST",
        status: 400,
        errors: [{ pointer: \`#/\${field}\` }],
      });
      await expect(stored(id)).resolves.toMatchObject({ ...row, version: 1 });
    },
  );
`,
      )}`,
    )}${when(
      has("delete"),
      `
  it("deletes ${context.one}", async () => {
    const id = await seed();

    const { body } = await send(DELETE, { input: { id } });

    expect(body.data.delete${E}).toEqual({ id });
    await expect(stored(id)).resolves.toBeNull();
  });
`,
    )}${idOperations(context)
      .map(
        (operation) => `
  it.each([
    [generateUuidV7(), "${entity.constant}_NOT_FOUND", 404],
    ["nope", "INVALID_REQUEST", 400],
  ])("refuses to ${operation} the id %s", async (id, code, status) => {
    const { body } = await send(${operation.toUpperCase()}, { input: { id } });

    expect(body.errors[0].extensions).toMatchObject({ code, status });
  });
`,
      )
      .join("")}});
`,
  );
}

function mcp(context: IContext): IBody {
  const { entity, has } = context;
  const { kebab } = entity;
  const field = changed(context);
  const updates = refusedUpdates(context, isWire);
  const creations = refused(context, isWire);
  const tools = [
    ...(["create", "update", "delete"] as const).filter(has),
    ...(has("search") ? ["find-by-criteria"] : []),
  ].map((action) => `"${kebab}-${action}"`);
  return spec(
    context,
    "mcp",
    `describe("${title(context, "over MCP")}", () => {
  let app: INestApplication;
  let client: Client;
@database

  beforeAll(async () => {
    app = await startApp();
    const authorization = \`Bearer \${await accessToken()}\`;
    const url = \`\${await app.getUrl()}/mcp\`.replace("[::1]", "localhost");
    client = new Client({ name: "e2e", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(url), {
        requestInit: { headers: { authorization } },
      }),
    );
  });

  afterAll(async () => {
    await client.close();
    await app.close();
  });

  const call = async (name: string, args: object) => {
    const result = await client.callTool({
      name,
      arguments: args as Record<string, unknown>,
    });
    const [content] = result.content as { text: string }[];
    return { isError: result.isError, body: JSON.parse(content!.text) };
  };

  it("lists its tools", async () => {
    const { tools } = await client.listTools();

    expect(tools.map(({ name }) => name)).toEqual(
      expect.arrayContaining([${tools.join(", ")}]),
    );
  });
${when(
  has("create"),
  `
  it("creates ${context.one}", async () => {
    const { body } = await call("${kebab}-create", input);

    await expect(stored(body.id)).resolves.toMatchObject({
      ...row,
      version: 1,
    });
  });
${when(
  creations.length > 0,
  `
  it.each([
${lines(creations, ({ field, code }) => `    ["${field.name}", ${code}, "${problemCode(field)}"],`)}
  ])("answers 400 to a wrong %s: %j", async (field, value, code) => {
    await expect(
      call("${kebab}-create", { ...input, [field]: value }),
    ).resolves.toMatchObject({
      isError: true,
      body: {
        code: "INVALID_REQUEST",
        status: 400,
        errors: [{ pointer: \`#/\${field}\`, code }],
      },
    });
  });
`,
)}`,
)}${when(
      has("search"),
      `
  describe("the list", () => {
@seedList
    const list = (criteria: object) =>
      call("${kebab}-find-by-criteria", criteria);

    it("reads them back", async () => {
      const { body } = await list({ filters: window, sorts: byCreatedAt });

      expect(body).toEqual({
        items: [expected(0), expected(1), expected(2)],
        total: 3,
        page: 1,
        pageSize: 20,
      });
    });

    it("sorts and paginates", async () => {
      const { body } = await list({
        filters: window,
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 2 },
      });

      expect(body).toMatchObject({ items: [expected(0)], total: 3, page: 2 });
    });
${when(
  filters(context).length > 0,
  `
    it.each([
${lines(filters(context), (item) => `      ${item}`)}
    ] as [string, string, number[]][])("filters by %s", async (field, value, found) => {
      const { body } = await list({
        filters: [...window, { field, operator: "eq", value }],
        sorts: byCreatedAt,
      });

      expect(body.items).toEqual(found.map(expected));
    });
`,
)}
    it.each([
      { pagination: { pageSize: 101 } },
      { sorts: [{ field: "version", direction: "asc" }] },
${lines(typedFilters(context), (name) => `      { filters: [{ field: ${name}, operator: "eq", value: "x" }] },`)}
    ])("answers 400 to %j", async (criteria) => {
      await expect(list(criteria)).resolves.toMatchObject({
        isError: true,
        body: { code: "INVALID_REQUEST", status: 400 },
      });
    });
  });
`,
    )}${when(
      has("update"),
      `
  it("updates only the field that it receives", async () => {
    const id = await seed();

    await expect(
      call("${kebab}-update", { id, ${field.name}: ${literal(field.sample.b)} }),
    ).resolves.toMatchObject({ body: { id } });

    await expect(stored(id)).resolves.toMatchObject({
      ...row,
      ${field.name}: ${stored(field, field.sample.b)},
      version: 2,
    });
  });
${when(
  optional(context).length > 0,
  `
  it("clears an optional field with null", async () => {
    const id = await seed();

    await call("${kebab}-update", { id, ${nulls(context)} });

    await expect(stored(id)).resolves.toMatchObject({ ${nulls(context)} });
  });
`,
)}${when(
        updates.length > 0,
        `
  it.each([
${lines(updates, (item) => `    ${item}`)}
  ] as [object, string][])(
    "answers 400 to the update %j and changes nothing",
    async (changes) => {
      const id = await seed();

      await expect(
        call("${kebab}-update", { id, ...changes }),
      ).resolves.toMatchObject({
        isError: true,
        body: { code: "INVALID_REQUEST", status: 400 },
      });
      await expect(stored(id)).resolves.toMatchObject({ ...row, version: 1 });
    },
  );
`,
      )}`,
    )}${when(
      has("delete"),
      `
  it("deletes ${context.one}", async () => {
    const id = await seed();

    await expect(call("${kebab}-delete", { id })).resolves.toMatchObject({
      body: { id },
    });
    await expect(stored(id)).resolves.toBeNull();
  });
`,
    )}${idOperations(context)
      .map(
        (operation) => `
  it.each([
    [generateUuidV7(), "${entity.constant}_NOT_FOUND", 404],
    ["nope", "INVALID_REQUEST", 400],
  ])("refuses to ${operation} the id %s", async (id, code, status) => {
    await expect(call("${kebab}-${operation}", { id })).resolves.toMatchObject({
      isError: true,
      body: { code, status },
    });
  });
`,
      )
      .join("")}});
`,
  );
}

function trpc(context: IContext): IBody {
  const { entity, plural, has } = context;
  const field = changed(context);
  const updates = refusedUpdates(context, isWire);
  const creations = refused(context, isWire);
  const api = `client.${plural.camel}`;
  return spec(
    context,
    "trpc",
    `describe("${title(context, "over tRPC")}", () => {
  let app: INestApplication;
  let client: ReturnType<typeof createTRPCClient<AppRouter>>;
@database

  beforeAll(async () => {
    app = await startApp();
    const url = \`\${await app.getUrl()}/trpc\`.replace("[::1]", "localhost");
    const authorization = \`Bearer \${await accessToken()}\`;
    client = createTRPCClient<AppRouter>({
      links: [httpBatchLink({ url, headers: { authorization } })],
    });
  });

  afterAll(async () => {
    await app.close();
  });
${when(
  has("create"),
  `
  it("creates ${context.one}", async () => {
    const { id } = await ${api}.create.mutate(input);

    await expect(stored(id)).resolves.toMatchObject({ ...row, version: 1 });
  });
${when(
  creations.length > 0,
  `
  it.each([
${lines(creations, ({ field, code }) => `    ["${field.name}", ${code}, "${problemCode(field)}"],`)}
  ])("answers 400 to a wrong %s: %j", async (field, value, code) => {
    await expect(
      ${api}.create.mutate({ ...input, [field]: value }),
    ).rejects.toMatchObject({
      data: {
        problem: {
          code: "INVALID_REQUEST",
          status: 400,
          errors: [{ pointer: \`#/\${field}\`, code }],
        },
      },
    });
  });
`,
)}`,
)}${when(
      has("search"),
      `
  describe("the list", () => {
@seedList
    const list = (criteria: object) =>
      ${api}.findByCriteria.query(criteria);

    it("reads them back", async () => {
      await expect(
        list({ filters: window, sorts: byCreatedAt }),
      ).resolves.toEqual({
        items: [expected(0), expected(1), expected(2)],
        total: 3,
        page: 1,
        pageSize: 20,
      });
    });

    it("sorts and paginates", async () => {
      await expect(
        list({
          filters: window,
          sorts: [{ field: "createdAt", direction: "desc" }],
          pagination: { page: 2, pageSize: 2 },
        }),
      ).resolves.toMatchObject({ items: [expected(0)], total: 3, page: 2 });
    });
${when(
  filters(context).length > 0,
  `
    it.each([
${lines(filters(context), (item) => `      ${item}`)}
    ] as [string, string, number[]][])("filters by %s", async (field, value, found) => {
      const { items } = await list({
        filters: [...window, { field, operator: "eq", value }],
        sorts: byCreatedAt,
      });

      expect(items).toEqual(found.map(expected));
    });
`,
)}
    it.each([
      { pagination: { pageSize: 101 } },
      { sorts: [{ field: "version", direction: "asc" }] },
${lines(typedFilters(context), (name) => `      { filters: [{ field: ${name}, operator: "eq", value: "x" }] },`)}
    ])("answers 400 to %j", async (criteria) => {
      await expect(list(criteria)).rejects.toMatchObject({
        data: { httpStatus: 400 },
      });
    });
  });
`,
    )}${when(
      has("update"),
      `
  it("updates only the field that it receives", async () => {
    const id = await seed();

    await expect(
      ${api}.update.mutate({ id, ${field.name}: ${literal(field.sample.b)} }),
    ).resolves.toEqual({ id });

    await expect(stored(id)).resolves.toMatchObject({
      ...row,
      ${field.name}: ${stored(field, field.sample.b)},
      version: 2,
    });
  });
${when(
  optional(context).length > 0,
  `
  it("clears an optional field with null", async () => {
    const id = await seed();

    await ${api}.update.mutate({ id, ${nulls(context)} });

    await expect(stored(id)).resolves.toMatchObject({ ${nulls(context)} });
  });
`,
)}${when(
        updates.length > 0,
        `
  it.each([
${lines(updates, (item) => `    ${item}`)}
  ] as [object, string][])(
    "answers 400 to the update %j and changes nothing",
    async (changes) => {
      const id = await seed();

      await expect(
        ${api}.update.mutate({ id, ...changes }),
      ).rejects.toMatchObject({ data: { httpStatus: 400 } });
      await expect(stored(id)).resolves.toMatchObject({ ...row, version: 1 });
    },
  );
`,
      )}`,
    )}${when(
      has("delete"),
      `
  it("deletes ${context.one}", async () => {
    const id = await seed();

    await expect(${api}.delete.mutate({ id })).resolves.toEqual({ id });
    await expect(stored(id)).resolves.toBeNull();
  });
`,
    )}${idOperations(context)
      .map(
        (operation) => `
  it.each([
    [generateUuidV7(), "${entity.constant}_NOT_FOUND", 404],
    ["nope", "INVALID_REQUEST", 400],
  ])("refuses to ${operation} the id %s", async (id, code, status) => {
    await expect(${api}.${operation}.mutate({ id })).rejects.toMatchObject({
      data: { problem: { code, status } },
    });
  });
`,
      )
      .join("")}});
`,
  );
}

function persistence(context: IContext): IBody {
  const { entity, fields, has, commands } = context;
  const { pascal: E, camel: e, constant } = entity;
  const field = changed(context);
  const written = `  describe("the write repository", () => {
    let repository: I${E}WriteRepository;
    beforeAll(() => {
      repository = app.get(${constant}_WRITE_REPOSITORY_TOKEN, { strict: false });
    });

    const build = (id: ${E}IdValueObject) =>
      new ${E}Builder()
        .withId(id)
${lines(fields, (field) => `        .with${field.pascal}(${vo(field, `input.${field.name}`)})`)}
        .withCreatedAt(new DateValueObject(new Date(at)))
        .build();
    const save = async () => {
      const id = ${E}IdValueObject.generate();
      await repository.save(build(id));
      return id;
    };
    const find = async (id: ${E}IdValueObject) =>
      (await repository.findById(id))!;

${when(
  has("create") || has("update"),
  `
    async function expectOneWinner(saves: Promise<void>[]): Promise<void> {
      const results = await Promise.allSettled(saves);
      const lost = results.filter((result) => result.status === "rejected");

      expect(lost).toHaveLength(1);
      expect(lost[0]!.reason).toBeInstanceOf(VersionConflictException);
    }
`,
)}
    it("stores ${context.one} and reads it back", async () => {
      const id = await save();

      expect((await find(id)).toPrimitives()).toEqual(
        build(id).toPrimitives(),
      );
    });
${when(
  has("create"),
  `
    it("lets one of two inserts of the same id win", async () => {
      const id = ${E}IdValueObject.generate();

      await expectOneWinner([
        repository.save(build(id)),
        repository.save(build(id)),
      ]);
    });
`,
)}${when(
    has("update"),
    `
    it("lets one of two concurrent updates win", async () => {
      const id = await save();
      const first = await find(id);
      const second = await find(id);
      first.update({ ${field.name}: ${vo(field, literal(field.sample.b))} });
      second.update({ ${field.name}: ${vo(field, literal(field.sample.b))} });

      await expectOneWinner([repository.save(first), repository.save(second)]);
      await expect(find(id)).resolves.toMatchObject({ version: 2 });
    });
${when(
  optional(context).length > 0,
  `
    it("stores an optional field without a value", async () => {
      const id = await save();
      const ${e} = await find(id);
      ${e}.update({ ${nulls(context)} });

      await repository.save(${e});

      expect((await find(id)).toPrimitives()).toMatchObject({ ${nulls(context)} });
    });
`,
)}`,
  )}${when(
    has("delete"),
    `
    it("removes the row, unless the ${entity.words} changed since it was read", async () => {
      const id = await save();
      const old = await find(id);
      await repository.save(await find(id));

      await expect(repository.delete(old)).rejects.toThrow(
        VersionConflictException,
      );
      await expect(repository.findById(id)).resolves.not.toBeNull();

      await repository.delete(await find(id));
      await expect(repository.findById(id)).resolves.toBeNull();
    });
`,
  )}  });
`;
  const searched = `  describe("the read repository", () => {
    let repository: I${E}ReadRepository;
    const ids: string[] = [];
    beforeAll(async () => {
      repository = app.get(${constant}_READ_REPOSITORY_TOKEN, { strict: false });
      for (const [index, values] of rows.entries()) {
        ids.push(await seed(values, listed + index));
      }
    });

    const find = async (...filters: IFilter[]) => {
      const page = await repository.findByCriteria(
        new Criteria({
          filters: [
            { field: "createdAt", operator: "gte", value: new Date(listed) },
            {
              field: "createdAt",
              operator: "lt",
              value: new Date(listed + rows.length),
            },
            ...filters,
          ],
          sorts: [{ field: "createdAt", direction: "asc" }],
          pagination: { page: 1, pageSize: 20 },
        }),
      );
      return page.items;
    };

    it("reads the rows back", async () => {
      await expect(find()).resolves.toEqual(
        rows.map((values, index) => ({
          id: ids[index],
          ...values,
          createdAt: new Date(listed + index),
          version: 1,
        })),
      );
    });
${when(
  filters(context).length > 0,
  `
    it.each([
${lines(
  filterable(context),
  (field) =>
    `      ["${field.name}", ${stored(field, field.sample.a)}, [${matches(field).join(", ")}]],`,
)}
    ] as [string, Date | string | number | boolean, number[]][])("filters by %s", async (field, value, found) => {
      const items = await find({ field, operator: "eq", value });

      expect(items.map(({ id }) => id)).toEqual(found.map((index) => ids[index]));
    });
`,
)}  });
`;
  return spec(
    context,
    "persistence",
    `describe("${title(context, "persistence")}", () => {
  let app: INestApplication;
@database

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

${[...(commands ? [written] : []), ...(has("search") ? [searched] : [])].join("\n")}});
`,
  );
}

export function e2eTemplates(context: IContext): IBody[] {
  return [
    persistence(context),
    ...(context.uses("rest") ? [rest(context)] : []),
    ...(context.uses("graphql") ? [graphql(context)] : []),
    ...(context.uses("mcp") ? [mcp(context)] : []),
    ...(context.uses("trpc") ? [trpc(context)] : []),
  ];
}
