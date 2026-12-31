/** The functions of `api/` of the chosen client, with their specs. */
import type { IBody } from "../../output/imports.ts";
import { file, lines, when } from "../api/context.ts";
import { literal } from "../api/samples.ts";
import { record, type IWebContext } from "./context.ts";

const header = (context: IWebContext) =>
  `/** Names the ${context.many} in the query keys of the hooks. */
export const ${context.entity.constant}_QUERY_RESOURCE = "${context.plural.kebab}";`;

/** The module of the functions, without its extension. */
export const apiModule = ({ web, client, entity }: IWebContext) =>
  `${web}/api/${client}/${entity.kebab}/${entity.kebab}.${client}`;

const source = (context: IWebContext, types: string[], functions: string[]) =>
  `${header(context)}\n\n${types.join("\n\n")}\n\n${functions.join("\n\n")}\n`;

function restApi(context: IWebContext): IBody {
  const { entity, plural, has, prop } = context;
  const { pascal: E } = entity;
  const path = `/v1/${plural.kebab}`;
  const client = `{ http = httpClient }: Pick<IDependencies, "http">`;
  const types = [
    `export type I${E} = ${E}RestResponseDto;`,
    ...(has("create")
      ? [
          `export type INew${E} = ${E}ControllerCreateV1Payload;`,
          `export type I${E}Created = ${E}CreatedRestResponseDto;`,
        ]
      : []),
    ...(has("update")
      ? [
          `/** The fields that are not here stay as they are. */
export type I${E}Update = ${E}ControllerUpdateV1Payload & Pick<I${E}, "id">;`,
          `export type I${E}Updated = ${E}UpdatedRestResponseDto;`,
        ]
      : []),
    ...(has("delete")
      ? [
          `export type I${E}Delete = Pick<I${E}, "id">;`,
          `export type I${E}Deleted = Pick<I${E}, "id">;`,
        ]
      : []),
  ];
  const functions = [
    `export function find${plural.pascal}(
  ${client},
  criteria: Criteria,
  signal: AbortSignal,
): Promise<${E}PageRestResponseDto> {
  return http.get<${E}PageRestResponseDto>(
    \`${path}?\${criteriaToQueryString(criteria)}\`,
    { signal },
  );
}`,
    ...(has("create")
      ? [
          `export function create${E}(
  ${client},
  ${prop}: INew${E},
): Promise<I${E}Created> {
  return http.post<I${E}Created>("${path}", { body: ${prop} });
}`,
        ]
      : []),
    ...(has("update")
      ? [
          `export function update${E}(
  ${client},
  { id, ...changes }: I${E}Update,
): Promise<I${E}Updated> {
  return http.patch<I${E}Updated>(\`${path}/\${id}\`, { body: changes });
}`,
        ]
      : []),
    ...(has("delete")
      ? [
          `export async function delete${E}(
  ${client},
  { id }: I${E}Delete,
): Promise<I${E}Deleted> {
  // The api answers 204, with no body.
  await http.delete(\`${path}/\${id}\`);
  return { id };
}`,
        ]
      : []),
  ];
  return file(`${apiModule(context)}.ts`, source(context, types, functions), [
    "Criteria",
  ]);
}

function trpcApi(context: IWebContext): IBody {
  const { entity, plural, has, prop } = context;
  const { pascal: E } = entity;
  const client = `{ trpc = trpcClient }: Pick<IDependencies, "trpc">`;
  const types = [
    `export type I${E} = Outputs["findByCriteria"]["items"][number];`,
    ...(has("create")
      ? [
          `export type INew${E} = Inputs["create"];`,
          `export type I${E}Created = Outputs["create"];`,
        ]
      : []),
    ...(has("update")
      ? [
          `/** The fields that are not here stay as they are. */
export type I${E}Update = Inputs["update"];`,
          `export type I${E}Updated = Outputs["update"];`,
        ]
      : []),
    ...(has("delete")
      ? [
          `export type I${E}Delete = Inputs["delete"];`,
          `export type I${E}Deleted = Outputs["delete"];`,
        ]
      : []),
  ];
  const mutation = (action: string, type: string, result: string) =>
    `export function ${action}${E}(
  ${client},
  ${prop}: ${type},
): Promise<${result}> {
  return trpc.${plural.camel}.${action}.mutate(${prop});
}`;
  const functions = [
    `export function find${plural.pascal}(
  ${client},
  { filters, sorts, pagination }: Criteria,
  signal: AbortSignal,
): Promise<Outputs["findByCriteria"]> {
  const input: Inputs["findByCriteria"] = {
    filters: filters.map(({ field, operator, value }) => ({
      field,
      operator,
      value: Array.isArray(value) ? value.map(toText) : toText(value),
    })),
    sorts: [...sorts],
    ...(pagination && { pagination: { ...pagination } }),
  };
  return trpc.${plural.camel}.findByCriteria.query(input, { signal });
}`,
    ...(has("create") ? [mutation("create", `INew${E}`, `I${E}Created`)] : []),
    ...(has("update")
      ? [mutation("update", `I${E}Update`, `I${E}Updated`)]
      : []),
    ...(has("delete")
      ? [mutation("delete", `I${E}Delete`, `I${E}Deleted`)]
      : []),
  ];
  return file(
    `${apiModule(context)}.ts`,
    `type Inputs = inferRouterInputs<AppRouter>["${plural.camel}"];
type Outputs = inferRouterOutputs<AppRouter>["${plural.camel}"];

${header(context)}

${types.join("\n\n")}

// The api reads the values as text, and a date as ISO 8601.
const toText = (value: unknown) =>
  value instanceof Date ? value.toISOString() : String(value);

${functions.join("\n\n")}
`,
    ["Criteria"],
  );
}

const document = (
  context: IWebContext,
  folder: "queries" | "mutations",
  action: string,
  body: string,
) => {
  const kind = folder === "queries" ? "query" : "mutation";
  const name = `${context.entity.kebab}-${action}`;
  return file(
    `${context.web}/api/graphql/${folder}/${name}/${name}.graphql-${kind}.ts`,
    body,
  );
};

function graphqlDocuments(context: IWebContext): IBody[] {
  const { web, entity, plural, fields, has } = context;
  const { pascal: E, kebab, constant } = entity;
  const names = [
    "id",
    ...fields.map(({ name }) => name),
    "createdAt",
    "version",
  ];
  return [
    file(
      `${web}/api/graphql/fragments/${kebab}/${kebab}.graphql-fragment.ts`,
      `export const ${constant}_FRAGMENT = String(/* GraphQL */ \`
  fragment ${E}Fields on ${E} {
${lines(names, (name) => `    ${name}`)}
  }
\`);
`,
    ),
    document(
      context,
      "queries",
      "find-by-criteria",
      `export const ${constant}_FIND_BY_CRITERIA_QUERY = String(/* GraphQL */ \`
  query ${E}FindByCriteria($criteria: CriteriaInput) {
    ${plural.camel}(criteria: $criteria) {
      items {
        ...${E}Fields
      }
      total
      page
      pageSize
    }
  }
  \${${constant}_FRAGMENT}
\`);
`,
    ),
    ...(["create", "update", "delete"] as const).filter(has).map((action) => {
      const Action = action.charAt(0).toUpperCase() + action.slice(1);
      return document(
        context,
        "mutations",
        action,
        `export const ${constant}_${action.toUpperCase()}_MUTATION = String(/* GraphQL */ \`
  mutation ${E}${Action}($input: ${E}${Action}Input!) {
    ${action}${E}(input: $input) {
      id
    }
  }
\`);
`,
      );
    }),
  ];
}

function graphqlApi(context: IWebContext): IBody {
  const { entity, plural, has, prop } = context;
  const { pascal: E, constant } = entity;
  const client = `{ graphql = graphqlClient }: Pick<IDependencies, "graphql">`;
  const types = [
    `export type I${E} = I${E}FindByCriteriaQuery["${plural.camel}"]["items"][number];`,
    ...(has("create")
      ? [
          `export type INew${E} = I${E}CreateMutationVariables["input"];`,
          `export type I${E}Created = I${E}CreateMutation["create${E}"];`,
        ]
      : []),
    ...(has("update")
      ? [
          `/** The fields that are not here stay as they are. */
export type I${E}Update = I${E}UpdateMutationVariables["input"];`,
          `export type I${E}Updated = I${E}UpdateMutation["update${E}"];`,
        ]
      : []),
    ...(has("delete")
      ? [
          `export type I${E}Delete = I${E}DeleteMutationVariables["input"];`,
          `export type I${E}Deleted = I${E}DeleteMutation["delete${E}"];`,
        ]
      : []),
  ];
  const mutation = (
    action: string,
    type: string,
    result: string,
    done: string,
  ) => {
    const Action = action.charAt(0).toUpperCase() + action.slice(1);
    return `export async function ${action}${E}(
  ${client},
  ${prop}: ${type},
): Promise<${result}> {
  const variables: I${E}${Action}MutationVariables = { input: ${prop} };
  const { ${action}${E}: ${done} } = await graphql.graphql<I${E}${Action}Mutation>(
    ${constant}_${action.toUpperCase()}_MUTATION,
    { variables },
  );
  return ${done};
}`;
  };
  const functions = [
    `export async function find${plural.pascal}(
  ${client},
  { filters, sorts, pagination }: Criteria,
  signal: AbortSignal,
): Promise<I${E}FindByCriteriaQuery["${plural.camel}"]> {
  // A date of a filter is sent as ISO 8601, which the api reads.
  const variables: I${E}FindByCriteriaQueryVariables = {
    criteria: {
      filters: [...filters],
      sorts: [...sorts],
      ...(pagination && { pagination: { ...pagination } }),
    },
  };
  const { ${plural.camel} } = await graphql.graphql<I${E}FindByCriteriaQuery>(
    ${constant}_FIND_BY_CRITERIA_QUERY,
    { variables, signal },
  );
  return ${plural.camel};
}`,
    ...(has("create")
      ? [mutation("create", `INew${E}`, `I${E}Created`, "created")]
      : []),
    ...(has("update")
      ? [mutation("update", `I${E}Update`, `I${E}Updated`, "updated")]
      : []),
    ...(has("delete")
      ? [mutation("delete", `I${E}Delete`, `I${E}Deleted`, "deleted")]
      : []),
  ];
  return file(`${apiModule(context)}.ts`, source(context, types, functions), [
    "Criteria",
  ]);
}

/** The record of a spec, typed with the response of the api. */
const stored = (context: IWebContext) =>
  `const ${context.prop}: I${context.entity.pascal} = {
  id: "1",
${record(context.fields)}
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};
const page = { items: [${context.prop}], total: 1, page: 2, pageSize: 20 };
`;

/** The fields of a new record. */
const newRecord = (context: IWebContext) => `{
${record(context.fields)}
}`;

/** A change of one field. */
const changes = ({ fields }: IWebContext) =>
  `{ id: "1", ${fields[0]!.name}: ${literal(fields[0]!.b)} }`;

const issue = (context: IWebContext) => `const issue = {
      detail: "Not valid",
      pointer: "#/${context.fields[0]!.name}",
      code: "INVALID_VALUE",
    };`;

/** The rejection of the api, the same for tRPC and GraphQL. */
function rejection(context: IWebContext): string {
  const call = context.has("create")
    ? `create${context.entity.pascal}({}, ${newRecord(context)})`
    : `find${context.plural.pascal}(
      {},
      new Criteria(),
      new AbortController().signal,
    )`;
  return `const error = await ${call}.catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect(error).toMatchObject({
      code: "INVALID_REQUEST",
      status: 400,
      detail: "Invalid",
      issues: [issue],
    });`;
}

/** The filter of a spec: on the field of the search box, when there is one. */
const specFilter = ({ search }: IWebContext) =>
  search
    ? {
        code: `{ field: "${search.name}", operator: "contains", value: "a b" }`,
        query: `filter[${search.name}][contains]=a%20b`,
      }
    : {
        code: `{ field: "createdAt", operator: "eq", value: "2026" }`,
        query: "filter[createdAt][eq]=2026",
      };

function restSpec(context: IWebContext): string {
  const { entity, plural, fields, has } = context;
  const E = entity.pascal;
  const path = `/v1/${plural.kebab}`;
  const filter = specFilter(context);
  return `describe("find${plural.pascal}", () => {
  it("sends the criteria as a query string, with the signal", async () => {
    const get = vi
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 20 });
    const { signal } = new AbortController();

    const page = await find${plural.pascal}(
      { http: { get } as unknown as IHttpClient },
      new Criteria({
        filters: [${filter.code.replace(/operator: "(\w+)"/, 'operator: "$1"')}],
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 20 },
      }),
      signal,
    );

    expect(get).toHaveBeenCalledWith(
      "${path}?${filter.query}&sort=-createdAt&page=2&pageSize=20",
      { signal },
    );
    expect(page.page).toBe(2);
  });
});
${when(
  has("create"),
  `
describe("create${E}", () => {
  it("posts the ${entity.words}", async () => {
    const post = vi.fn().mockResolvedValue({ id: "1" });

    const result = await create${E}(
      { http: { post } as unknown as IHttpClient },
      ${newRecord(context)},
    );

    expect(post).toHaveBeenCalledWith("${path}", {
      body: ${newRecord(context)},
    });
    expect(result).toEqual({ id: "1" });
  });
});
`,
)}${when(
    has("update"),
    `
describe("update${E}", () => {
  it("patches only the fields that it gets", async () => {
    const patch = vi.fn().mockResolvedValue({ id: "1" });

    const result = await update${E}(
      { http: { patch } as unknown as IHttpClient },
      ${changes(context)},
    );

    expect(patch.mock.calls).toStrictEqual([
      ["${path}/1", { body: { ${fields[0]!.name}: ${literal(fields[0]!.b)} } }],
    ]);
    expect(result).toEqual({ id: "1" });
  });
});
`,
  )}${when(
    has("delete"),
    `
describe("delete${E}", () => {
  it("deletes the ${entity.words}, and answers its id as the other clients", async () => {
    // A 204 has no body.
    const remove = vi.fn().mockResolvedValue(undefined);

    const result = await delete${E}(
      { http: { delete: remove } as unknown as IHttpClient },
      { id: "1" },
    );

    expect(remove.mock.calls).toEqual([["${path}/1"]]);
    expect(result).toEqual({ id: "1" });
  });
});
`,
  )}
describe("the default client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the api under /api", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({ items: [], total: 0, page: 1, pageSize: 20 }),
    );
    vi.stubGlobal("fetch", fetch);

    await find${plural.pascal}(
      {},
      new Criteria({ pagination: { page: 1, pageSize: 20 } }),
      new AbortController().signal,
    );

    expect(fetch.mock.calls[0]![0]).toBe("/api${path}?page=1&pageSize=20");
  });
});
`;
}

function trpcSpec(context: IWebContext): string {
  const { entity, plural, has } = context;
  const E = entity.pascal;
  const filter = specFilter(context);
  const mutation = (action: string, input: string, what: string) => `
describe("${action}${E}", () => {
  it("sends ${what}", async () => {
    const mutate = vi.fn().mockResolvedValue({ id: "1" });

    const result = await ${action}${E}(
      { trpc: trpc({ ${action}: { mutate } }) },
      ${input},
    );

    expect(mutate.mock.calls).toStrictEqual([[${input}]]);
    expect(result).toEqual({ id: "1" });
  });
});
`;
  return `// Typed with the response of the api: a field that changes there fails here.
${stored(context)}
const trpc = (${plural.camel}: object) =>
  ({ ${plural.camel} }) as unknown as NonNullable<IDependencies["trpc"]>;

describe("find${plural.pascal}", () => {
  it("sends the criteria as the input, with the signal", async () => {
    const query = vi.fn().mockResolvedValue(page);
    const { signal } = new AbortController();

    const result = await find${plural.pascal}(
      { trpc: trpc({ findByCriteria: { query } }) },
      new Criteria({
        filters: [
          ${filter.code},
          {
            field: "createdAt",
            operator: "gte",
            value: new Date("2026-01-02T03:04:05.000Z"),
          },
          { field: "createdAt", operator: "in", value: ["a", 1] },
        ],
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 20 },
      }),
      signal,
    );

    expect(query).toHaveBeenCalledWith(
      {
        filters: [
          ${filter.code},
          {
            field: "createdAt",
            operator: "gte",
            value: "2026-01-02T03:04:05.000Z",
          },
          { field: "createdAt", operator: "in", value: ["a", "1"] },
        ],
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 20 },
      },
      { signal },
    );
    expect(result).toEqual(page);
  });
});
${when(has("create"), mutation("create", newRecord(context), `the ${entity.words}`))}${when(has("update"), mutation("update", changes(context), "only the fields that it gets"))}${when(has("delete"), mutation("delete", `{ id: "1" }`, `the id of the ${entity.words}`))}
describe("the default client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the api under /api", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json([{ result: { data: page } }]),
    );
    vi.stubGlobal("fetch", fetch);

    const result = await find${plural.pascal}(
      {},
      new Criteria(),
      new AbortController().signal,
    );

    expect(fetch.mock.calls[0]![0]).toMatch(
      /^\\/api\\/trpc\\/${plural.camel}\\.findByCriteria\\?batch=1&/,
    );
    expect(result).toEqual(page);
  });

  it("rejects with the same error as REST", async () => {
    ${issue(context)}
    vi.stubGlobal("fetch", async () =>
      Response.json(
        [
          {
            error: {
              message: "Invalid",
              code: -32600,
              data: {
                problem: {
                  code: "INVALID_REQUEST",
                  status: 400,
                  errors: [issue],
                },
              },
            },
          },
        ],
        { status: 400 },
      ),
    );

    ${rejection(context)}
  });
});
`;
}

function graphqlSpec(context: IWebContext): string {
  const { entity, plural, has } = context;
  const { pascal: E, constant } = entity;
  const filter = specFilter(context);
  const mutation = (action: string, input: string, what: string) => `
describe("${action}${E}", () => {
  it("sends ${what}", async () => {
    const graphql = vi.fn().mockResolvedValue({ ${action}${E}: { id: "1" } });

    const result = await ${action}${E}(
      { graphql: client(graphql) },
      ${input},
    );

    expect(graphql.mock.calls).toStrictEqual([
      [
        ${constant}_${action.toUpperCase()}_MUTATION,
        { variables: { input: ${input} } },
      ],
    ]);
    expect(result).toEqual({ id: "1" });
  });
});
`;
  return `// Typed with the schema of the api: a field that changes there fails here.
${stored(context)}
const client = (graphql: unknown) =>
  ({ graphql }) as NonNullable<IDependencies["graphql"]>;

describe("find${plural.pascal}", () => {
  it("sends the criteria as the variables, with the signal", async () => {
    const graphql = vi.fn().mockResolvedValue({ ${plural.camel}: page });
    const { signal } = new AbortController();
    const criteria = {
      filters: [${filter.code.replace(/operator: "(\w+)"/, 'operator: "$1" as const')}],
      sorts: [{ field: "createdAt", direction: "desc" as const }],
      pagination: { page: 2, pageSize: 20 },
    };

    const result = await find${plural.pascal}(
      { graphql: client(graphql) },
      new Criteria(criteria),
      signal,
    );

    expect(graphql).toHaveBeenCalledWith(${constant}_FIND_BY_CRITERIA_QUERY, {
      variables: { criteria },
      signal,
    });
    expect(result).toEqual(page);
  });
});
${when(has("create"), mutation("create", newRecord(context), `the ${entity.words} as the input`))}${when(has("update"), mutation("update", changes(context), "only the fields that it gets"))}${when(has("delete"), mutation("delete", `{ id: "1" }`, `the id of the ${entity.words} as the input`))}
describe("the default client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the api under /api, with a date as ISO 8601", async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
      async () => Response.json({ data: { ${plural.camel}: page } }),
    );
    vi.stubGlobal("fetch", fetch);

    const result = await find${plural.pascal}(
      {},
      new Criteria({
        filters: [
          {
            field: "createdAt",
            operator: "gte",
            value: new Date("2026-01-02T03:04:05.000Z"),
          },
        ],
      }),
      new AbortController().signal,
    );

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("/api/graphql");
    expect(JSON.parse(init.body as string).variables).toEqual({
      criteria: {
        filters: [
          {
            field: "createdAt",
            operator: "gte",
            value: "2026-01-02T03:04:05.000Z",
          },
        ],
        sorts: [],
      },
    });
    expect(result).toEqual(page);
  });

  it("rejects with the same error as REST", async () => {
    ${issue(context)}
    // GraphQL answers 200 also to an error.
    vi.stubGlobal("fetch", async () =>
      Response.json({
        errors: [
          {
            message: "Invalid",
            extensions: {
              code: "INVALID_REQUEST",
              status: 400,
              errors: [issue],
            },
          },
        ],
        data: null,
      }),
    );

    ${rejection(context)}
  });
});
`;
}

const API = {
  rest: { main: restApi, spec: restSpec },
  trpc: { main: trpcApi, spec: trpcSpec },
  graphql: { main: graphqlApi, spec: graphqlSpec },
};

export function apiFiles(context: IWebContext): IBody[] {
  const { main, spec } = API[context.client];
  return [
    ...(context.client === "graphql" ? graphqlDocuments(context) : []),
    main(context),
    file(`${apiModule(context)}.spec.ts`, spec(context)),
  ];
}
